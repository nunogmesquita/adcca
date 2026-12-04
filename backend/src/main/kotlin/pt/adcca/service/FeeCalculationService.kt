package pt.adcca.service

import java.math.BigDecimal
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.AthletePaymentOverviewResponse
import pt.adcca.controller.dto.EnrollmentPaymentResponse
import pt.adcca.controller.dto.FeeOverrideInfo
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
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

        val fee = monthlyFeeService.standardFee(athlete, settingsService.getSettings())
        val enrollmentPayments = fee.activities.map { (enrollment, feeBreakdown) ->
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

        return AthletePaymentOverviewResponse(
            athleteId = athlete.id.toString(),
            athleteName = athlete.name,
            enrollments = enrollmentPayments,
            athleteFeeOverride = athleteFeeOverride,
            totalMonthlyFee = fee.total,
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
}
