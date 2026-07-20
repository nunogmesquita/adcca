package pt.adcca.service

import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.AthletePaymentOverviewResponse
import pt.adcca.controller.dto.DiscountLineResponse
import pt.adcca.controller.dto.EnrollmentPaymentResponse
import pt.adcca.controller.dto.FeeBreakdownResponse
import pt.adcca.controller.dto.FeeOverrideInfo
import pt.adcca.controller.dto.MonthlyPaymentResponse
import pt.adcca.error.NotFoundException
import pt.adcca.model.AssociationSettings
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.Payment
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.AssociationSettingsRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.PaymentRepository
import java.math.BigDecimal
import java.math.RoundingMode
import java.util.UUID

@Service
class PaymentService(
    private val athleteRepository: AthleteRepository,
    private val enrollmentRepository: EnrollmentRepository,
    private val paymentRepository: PaymentRepository,
    private val settingsRepository: AssociationSettingsRepository,
    private val activityRepository: ActivityRepository,
    private val seasonService: SeasonService,
) {

    @Transactional(readOnly = true)
    fun getAthletePayments(athleteId: UUID): AthletePaymentOverviewResponse {
        val athlete = athleteRepository.findById(athleteId)
            .orElseThrow { NotFoundException("Atleta não encontrado: $athleteId") }

        val enrollments = enrollmentRepository.findByAthleteId(athleteId)
            .filter { it.status == EnrollmentStatus.ACTIVE }

        val settings = settingsRepository.findById(1L)
            .orElseGet { AssociationSettings() }

        val activeEnrollmentCount = enrollments.size
        val hasSibling = enrollments.any { it.submission.hasSibling } ||
            athlete.siblings.isNotEmpty() ||
            athleteRepository.findByParentId(athlete.parent.id!!).size > 1
        val isCoachChild = enrollments.any { it.submission.isCoachChild }

        val enrollmentPayments = enrollments.map { enrollment ->
            val feeBreakdown = computeFeeBreakdown(
                enrollment = enrollment,
                settings = settings,
                hasSibling = hasSibling,
                isCoachChild = isCoachChild,
                activeEnrollmentCount = activeEnrollmentCount,
            )

            val payments = paymentRepository.findByEnrollmentId(enrollment.id!!)
                .sortedBy { it.referenceMonth }

            EnrollmentPaymentResponse(
                enrollmentId = enrollment.id.toString(),
                sport = enrollment.sport,
                levelGroup = enrollment.levelGroup,
                activityId = enrollment.activity?.id?.toString(),
                feeBreakdown = feeBreakdown,
                payments = payments.map { it.toResponse() },
            )
        }

        val athleteFeeOverride = if (athlete.feeOverrideAmount != null) {
            FeeOverrideInfo(
                amount = athlete.feeOverrideAmount!!,
                note = athlete.feeOverrideNote,
            )
        } else {
            null
        }

        val totalMonthlyFee = if (athlete.feeOverrideAmount != null) {
            athlete.feeOverrideAmount!!
        } else {
            enrollmentPayments.sumOf { it.feeBreakdown.totalMonthlyFee }
        }

        return AthletePaymentOverviewResponse(
            athleteId = athlete.id.toString(),
            athleteName = athlete.name,
            enrollments = enrollmentPayments,
            athleteFeeOverride = athleteFeeOverride,
            totalMonthlyFee = totalMonthlyFee,
        )
    }

    fun computeFeeBreakdown(
        enrollment: Enrollment,
        settings: AssociationSettings,
        hasSibling: Boolean,
        isCoachChild: Boolean,
        activeEnrollmentCount: Int,
    ): FeeBreakdownResponse {
        // Check enrollment-level override first
        if (enrollment.feeOverrideAmount != null) {
            return FeeBreakdownResponse(
                basePrice = enrollment.feeOverrideAmount!!,
                discounts = emptyList(),
                totalMonthlyFee = enrollment.feeOverrideAmount!!,
                isOverridden = true,
                overrideNote = enrollment.feeOverrideNote,
            )
        }

        val activity = enrollment.activity ?: resolveActivityForEnrollment(enrollment)
        val basePrice = activity?.price ?: BigDecimal.ZERO

        val discounts = mutableListOf<DiscountLineResponse>()
        var applicableDiscounts = mutableListOf<Pair<String, BigDecimal>>()

        // Determine which discounts apply
        if (hasSibling) {
            applicableDiscounts.add("Desconto Irmão" to settings.siblingDiscount)
        }
        if (activeEnrollmentCount > 1) {
            applicableDiscounts.add("Desconto Multiatividade" to settings.multiActivityDiscount)
        }
        if (isCoachChild) {
            applicableDiscounts.add("Desconto Filho de Treinador" to settings.coachChildDiscount)
        }

        // Apply cumulativeness rules
        applicableDiscounts = filterByCumulativeness(
            discounts = applicableDiscounts,
            settings = settings,
        )

        var totalDiscount = BigDecimal.ZERO
        for ((label, percentage) in applicableDiscounts) {
            val discountAmount = basePrice.multiply(percentage)
                .divide(BigDecimal("100"), 2, RoundingMode.HALF_UP)
            discounts.add(
                DiscountLineResponse(
                    label = label,
                    percentage = percentage,
                    amount = discountAmount,
                ),
            )
            totalDiscount = totalDiscount.add(discountAmount)
        }

        val totalMonthlyFee = basePrice.subtract(totalDiscount)
            .max(BigDecimal.ZERO)

        return FeeBreakdownResponse(
            basePrice = basePrice,
            discounts = discounts,
            totalMonthlyFee = totalMonthlyFee,
        )
    }

    /**
     * Filters discounts based on cumulativeness settings.
     * If two discounts are NOT cumulative, only the highest one is applied.
     * If they ARE cumulative, both apply.
     */
    private fun filterByCumulativeness(
        discounts: MutableList<Pair<String, BigDecimal>>,
        settings: AssociationSettings,
    ): MutableList<Pair<String, BigDecimal>> {
        if (discounts.size <= 1) return discounts

        val sibling = discounts.find { it.first == "Desconto Irmão" }
        val multiActivity = discounts.find { it.first == "Desconto Multiatividade" }
        val coachChild = discounts.find { it.first == "Desconto Filho de Treinador" }

        val excluded = mutableSetOf<String>()

        excludeNonCumulative(sibling, multiActivity, settings.siblingMultiActivityCumulative, excluded)
        excludeNonCumulative(sibling, coachChild, settings.siblingCoachChildCumulative, excluded)
        excludeNonCumulative(multiActivity, coachChild, settings.multiActivityCoachChildCumulative, excluded)

        return discounts.filter { it.first !in excluded }.toMutableList()
    }

    /**
     * If two discounts are present and NOT cumulative, excludes the lower one.
     */
    private fun excludeNonCumulative(
        a: Pair<String, BigDecimal>?,
        b: Pair<String, BigDecimal>?,
        isCumulative: Boolean,
        excluded: MutableSet<String>,
    ) {
        if (a != null && b != null && !isCumulative) {
            val loser = if (a.second >= b.second) b.first else a.first
            excluded.add(loser)
        }
    }

    private fun Payment.toResponse(): MonthlyPaymentResponse {
        return MonthlyPaymentResponse(
            paymentId = id.toString(),
            referenceMonth = referenceMonth.toString(),
            amount = amount,
            status = status.name,
            paidAt = paidAt?.toString(),
        )
    }

    /**
     * When an enrollment has no assigned activity, tries to find the matching activity
     * by sport + levelGroup + active season. Since there's only one activity per
     * sport+level per season, this resolves the price for unassigned enrollments.
     */
    private fun resolveActivityForEnrollment(enrollment: Enrollment): pt.adcca.model.Activity? {
        val activeSeason = try {
            seasonService.getActiveSeason().name
        } catch (_: Exception) {
            return null
        }
        return activityRepository.findBySeasonAndSportAndLevelGroupKey(
            season = activeSeason,
            sport = enrollment.sport,
            levelGroupKey = enrollment.levelGroup,
        ).firstOrNull()
    }

    // --- Fee Override Operations ---

    @Transactional
    fun setAthleteFeeOverride(athleteId: UUID, amount: BigDecimal, note: String?) {
        val athlete = athleteRepository.findById(athleteId)
            .orElseThrow { NotFoundException("Atleta não encontrado: $athleteId") }
        athlete.feeOverrideAmount = amount
        athlete.feeOverrideNote = note?.trim()?.ifBlank { null }
        athleteRepository.save(athlete)
    }

    @Transactional
    fun clearAthleteFeeOverride(athleteId: UUID) {
        val athlete = athleteRepository.findById(athleteId)
            .orElseThrow { NotFoundException("Atleta não encontrado: $athleteId") }
        athlete.feeOverrideAmount = null
        athlete.feeOverrideNote = null
        athleteRepository.save(athlete)
    }

    @Transactional
    fun setEnrollmentFeeOverride(enrollmentId: UUID, amount: BigDecimal, note: String?): UUID {
        val enrollment = enrollmentRepository.findById(enrollmentId)
            .orElseThrow { NotFoundException("Inscrição não encontrada: $enrollmentId") }
        enrollment.feeOverrideAmount = amount
        enrollment.feeOverrideNote = note?.trim()?.ifBlank { null }
        enrollmentRepository.save(enrollment)
        return enrollment.athlete.id!!
    }

    @Transactional
    fun clearEnrollmentFeeOverride(enrollmentId: UUID): UUID {
        val enrollment = enrollmentRepository.findById(enrollmentId)
            .orElseThrow { NotFoundException("Inscrição não encontrada: $enrollmentId") }
        enrollment.feeOverrideAmount = null
        enrollment.feeOverrideNote = null
        enrollmentRepository.save(enrollment)
        return enrollment.athlete.id!!
    }
}
