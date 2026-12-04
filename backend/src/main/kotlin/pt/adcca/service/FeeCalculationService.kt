package pt.adcca.service

import java.math.BigDecimal
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.AthletePaymentOverviewResponse
import pt.adcca.controller.dto.EnrollmentPaymentResponse
import pt.adcca.controller.dto.FeeOverrideInfo
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.EnrollmentStatus
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentRepository

@Service
class FeeCalculationService(
    private val athleteRepository: AthleteRepository,
    private val enrollmentRepository: EnrollmentRepository,
    private val settingsService: SettingsService,
    private val monthlyFeeService: MonthlyFeeService,
) {

    @Transactional(readOnly = true)
    fun getAthletePayments(athleteId: UUID): AthletePaymentOverviewResponse {
        val athlete = athleteRepository.findById(athleteId)
            .orElseThrow { NotFoundException(Messages.ATHLETE_NOT_FOUND.format(athleteId)) }

        val enrollments = enrollmentRepository.findByAthleteId(athleteId)
            .filter { it.status == EnrollmentStatus.ACTIVE }

        val settings = settingsService.getSettings()
        val context = monthlyFeeService.resolveDiscountContext(athlete, enrollments)

        val enrollmentPayments = enrollments.map { enrollment ->
            val feeBreakdown = monthlyFeeService.computeFeeBreakdown(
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

    private companion object {
        const val JOIN_MONTH_PERCENTAGE_MIN = 0
        const val JOIN_MONTH_PERCENTAGE_MAX = 100
    }
}
