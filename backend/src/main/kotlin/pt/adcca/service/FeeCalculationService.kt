package pt.adcca.service

import java.math.BigDecimal
import java.math.RoundingMode
import java.time.YearMonth
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.AthletePaymentOverviewResponse
import pt.adcca.controller.dto.DiscountLineResponse
import pt.adcca.controller.dto.EnrollmentPaymentResponse
import pt.adcca.controller.dto.FeeBreakdownResponse
import pt.adcca.controller.dto.FeeOverrideInfo
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.AssociationSettings
import pt.adcca.model.Athlete
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentStatus
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentRepository

@Service
class FeeCalculationService(
    private val athleteRepository: AthleteRepository,
    private val enrollmentRepository: EnrollmentRepository,
    private val settingsService: SettingsService,
) {

    @Transactional(readOnly = true)
    fun getAthletePayments(athleteId: UUID): AthletePaymentOverviewResponse {
        val athlete = athleteRepository.findById(athleteId)
            .orElseThrow { NotFoundException(Messages.ATHLETE_NOT_FOUND.format(athleteId)) }

        val enrollments = enrollmentRepository.findByAthleteId(athleteId)
            .filter { it.status == EnrollmentStatus.ACTIVE }

        val settings = settingsService.getSettings()
        val context = resolveDiscountContext(athlete, enrollments)

        val enrollmentPayments = enrollments.map { enrollment ->
            val feeBreakdown = computeFeeBreakdown(
                enrollment = enrollment,
                settings = settings,
                hasSibling = context.hasSibling,
                isCoachChild = context.isCoachChild,
                activeEnrollmentCount = context.activeEnrollmentCount,
            )

            EnrollmentPaymentResponse(
                enrollmentId = enrollment.id.toString(),
                sport = enrollment.activity.sport,
                level = enrollment.activity.level,
                activityId = enrollment.activity.id.toString(),
                feeBreakdown = feeBreakdown,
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

    /**
     * Computes an enrollment's fee breakdown.
     *
     * When [billingMonth] is provided, the resulting [FeeBreakdownResponse.totalMonthlyFee] is
     * prorated for that month via [resolveMonthPercentage] (join-month tier or admin override,
     * 100% for later months, 0% before the first billed month). When [billingMonth] is null the
     * standard, un-prorated monthly fee is returned — this is what the payment-overview UI shows.
     */
    fun computeFeeBreakdown(
        enrollment: Enrollment,
        settings: AssociationSettings,
        hasSibling: Boolean,
        isCoachChild: Boolean,
        activeEnrollmentCount: Int,
        billingMonth: YearMonth? = null,
    ): FeeBreakdownResponse {
        val monthPercentage = resolveMonthPercentage(enrollment, billingMonth)

        if (enrollment.feeOverrideAmount != null) {
            val proratedOverride = applyPercentage(enrollment.feeOverrideAmount!!, monthPercentage)
            return FeeBreakdownResponse(
                basePrice = enrollment.feeOverrideAmount!!,
                discounts = emptyList(),
                totalMonthlyFee = proratedOverride,
                isOverridden = true,
                overrideNote = enrollment.feeOverrideNote,
            )
        }

        val activity = enrollment.activity
        val basePrice = activity.price

        var applicableDiscounts = mutableListOf<Pair<String, BigDecimal>>()

        if (hasSibling) {
            applicableDiscounts.add(BROTHER_DISCOUNT_KEY to settings.siblingDiscount)
        }
        if (activeEnrollmentCount > 1) {
            applicableDiscounts.add(MULTI_ACTIVITY_DISCOUNT_KEY to settings.multiActivityDiscount)
        }
        if (isCoachChild) {
            applicableDiscounts.add(COACH_SON_DISCOUNT_KEY to settings.coachChildDiscount)
        }

        applicableDiscounts = filterByCumulativeness(
            discounts = applicableDiscounts,
            settings = settings,
        )

        val discounts = mutableListOf<DiscountLineResponse>()
        var totalDiscount = BigDecimal.ZERO
        for ((label, percentage) in applicableDiscounts) {
            val discountAmount = basePrice.multiply(percentage)
                .divide(HUNDRED_PERCENT, 2, RoundingMode.HALF_UP)
            discounts.add(
                DiscountLineResponse(
                    label = label,
                    percentage = percentage,
                    amount = discountAmount,
                ),
            )
            totalDiscount = totalDiscount.add(discountAmount)
        }

        val postDiscountFee = basePrice.subtract(totalDiscount)
            .max(BigDecimal.ZERO)
        val totalMonthlyFee = applyPercentage(postDiscountFee, monthPercentage)

        return FeeBreakdownResponse(
            basePrice = basePrice,
            discounts = discounts,
            totalMonthlyFee = totalMonthlyFee,
            billedBase = applyPercentage(basePrice, monthPercentage),
        )
    }

    /**
     * The proration percentage to apply to [enrollment]'s fee for [billingMonth]:
     * - null [billingMonth] -> 100% (no proration; used by the standard payment overview),
     * - the join month -> the admin override [Enrollment.joinMonthFeePercentage] if set, else the
     *   default tier from [BillingCalendar],
     * - any other month -> the [BillingCalendar] value (100% after the first billed month, 0% before).
     */
    private fun resolveMonthPercentage(enrollment: Enrollment, billingMonth: YearMonth?): BigDecimal {
        if (billingMonth == null) return HUNDRED_PERCENT
        val start = enrollment.effectiveStartDate
        val override = enrollment.joinMonthFeePercentage
        return if (override != null && BillingCalendar.isJoinMonth(start, billingMonth)) {
            BigDecimal(override)
        } else {
            BillingCalendar.monthPercentage(start, billingMonth)
        }
    }

    private fun applyPercentage(amount: BigDecimal, percentage: BigDecimal): BigDecimal =
        amount.multiply(percentage)
            .divide(HUNDRED_PERCENT, 2, RoundingMode.HALF_UP)

    private fun filterByCumulativeness(
        discounts: MutableList<Pair<String, BigDecimal>>,
        settings: AssociationSettings,
    ): MutableList<Pair<String, BigDecimal>> {
        if (discounts.size <= 1) return discounts

        val sibling = discounts.find { it.first == BROTHER_DISCOUNT_KEY }
        val multiActivity = discounts.find { it.first == MULTI_ACTIVITY_DISCOUNT_KEY }
        val coachChild = discounts.find { it.first == COACH_SON_DISCOUNT_KEY }

        val excluded = mutableSetOf<String>()

        excludeNonCumulative(sibling, multiActivity, settings.siblingMultiActivityCumulative, excluded)
        excludeNonCumulative(sibling, coachChild, settings.siblingCoachChildCumulative, excluded)
        excludeNonCumulative(multiActivity, coachChild, settings.multiActivityCoachChildCumulative, excluded)

        return discounts.filter { it.first !in excluded }.toMutableList()
    }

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

    // --- Fee Override Operations ---

    @Transactional
    fun setAthleteFeeOverride(athleteId: UUID, amount: BigDecimal, note: String?) {
        val athlete = athleteRepository.findById(athleteId)
            .orElseThrow { NotFoundException(Messages.ATHLETE_NOT_FOUND.format(athleteId)) }
        athlete.feeOverrideAmount = amount
        athlete.feeOverrideNote = note?.trim()?.ifBlank { null }
        athleteRepository.save(athlete)
    }

    @Transactional
    fun clearAthleteFeeOverride(athleteId: UUID) {
        val athlete = athleteRepository.findById(athleteId)
            .orElseThrow { NotFoundException(Messages.ATHLETE_NOT_FOUND.format(athleteId)) }
        athlete.feeOverrideAmount = null
        athlete.feeOverrideNote = null
        athleteRepository.save(athlete)
    }

    @Transactional
    fun setEnrollmentFeeOverride(enrollmentId: UUID, amount: BigDecimal, note: String?): UUID {
        val enrollment = enrollmentRepository.findById(enrollmentId)
            .orElseThrow { NotFoundException(Messages.ENROLLMENT_NOT_FOUND.format(enrollmentId)) }
        enrollment.feeOverrideAmount = amount
        enrollment.feeOverrideNote = note?.trim()?.ifBlank { null }
        enrollmentRepository.save(enrollment)
        return enrollment.athlete.id!!
    }

    @Transactional
    fun clearEnrollmentFeeOverride(enrollmentId: UUID): UUID {
        val enrollment = enrollmentRepository.findById(enrollmentId)
            .orElseThrow { NotFoundException(Messages.ENROLLMENT_NOT_FOUND.format(enrollmentId)) }
        enrollment.feeOverrideAmount = null
        enrollment.feeOverrideNote = null
        enrollmentRepository.save(enrollment)
        return enrollment.athlete.id!!
    }

    /**
     * Sets the admin override for the enrollment's join-month proration percentage (0-100),
     * replacing the default tier for the enrollment's first billed month only.
     */
    @Transactional
    fun setJoinMonthFeePercentage(enrollmentId: UUID, percentage: Int): UUID {
        if (percentage !in JOIN_MONTH_PERCENTAGE_MIN..JOIN_MONTH_PERCENTAGE_MAX) {
            throw BadRequestException(Messages.JOIN_MONTH_PERCENTAGE_INVALID)
        }
        val enrollment = enrollmentRepository.findById(enrollmentId)
            .orElseThrow { NotFoundException(Messages.ENROLLMENT_NOT_FOUND.format(enrollmentId)) }
        enrollment.joinMonthFeePercentage = percentage
        enrollmentRepository.save(enrollment)
        return enrollment.athlete.id!!
    }

    /** Clears the join-month override so the default proration tier applies again. */
    @Transactional
    fun clearJoinMonthFeePercentage(enrollmentId: UUID): UUID {
        val enrollment = enrollmentRepository.findById(enrollmentId)
            .orElseThrow { NotFoundException(Messages.ENROLLMENT_NOT_FOUND.format(enrollmentId)) }
        enrollment.joinMonthFeePercentage = null
        enrollmentRepository.save(enrollment)
        return enrollment.athlete.id!!
    }

    /**
     * Resolves discount eligibility context for an athlete's active enrollments.
     */
    fun resolveDiscountContext(
        athlete: Athlete,
        enrollments: List<Enrollment>,
    ): DiscountContext {
        return DiscountContext(
            activeEnrollmentCount = enrollments.size,
            hasSibling = enrollments.any { it.submission.hasSibling } ||
                athlete.siblings.isNotEmpty() ||
                athleteRepository.findByParentId(athlete.parent.id!!).size > 1,
            isCoachChild = enrollments.any { it.submission.isCoachChild },
        )
    }

    private companion object {
        const val BROTHER_DISCOUNT_KEY = "Desconto Irmão"
        const val MULTI_ACTIVITY_DISCOUNT_KEY = "Desconto Multiatividade"
        const val COACH_SON_DISCOUNT_KEY = "Desconto Filho de Treinador"
        const val JOIN_MONTH_PERCENTAGE_MIN = 0
        const val JOIN_MONTH_PERCENTAGE_MAX = 100
        val HUNDRED_PERCENT: BigDecimal = BigDecimal("100")
    }
}

data class DiscountContext(
    val activeEnrollmentCount: Int,
    val hasSibling: Boolean,
    val isCoachChild: Boolean,
)
