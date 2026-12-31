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
import pt.adcca.model.Athlete
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.findCurrentAndLaterNames

@Service
class FeeCalculationService(
    private val athleteRepository: AthleteRepository,
    private val enrollmentRepository: EnrollmentRepository,
    private val settingsService: SettingsService,
    private val monthlyFeeService: MonthlyFeeService,
    private val seasonRepository: SeasonRepository,
) {

    /** The athlete's normal monthly fee in each season they have an activity in, by season. */
    @Transactional(readOnly = true)
    fun feesBySeason(athleteId: UUID): Map<String, StandardFee> =
        monthlyFeeService.standardFees(findAthlete(athleteId), settingsService.getSettings())

    /** The active season's fees, which the total is for, then those of any later season already created. */
    @Transactional(readOnly = true)
    fun getAthletePayments(athleteId: UUID): AthletePaymentOverviewResponse {
        val athlete = findAthlete(athleteId)

        val fees = monthlyFeeService.standardFees(athlete, settingsService.getSettings())
        val seasons = seasonRepository.findCurrentAndLaterNames()
        val enrollmentPayments = seasons.flatMap { fees[it]?.activities.orEmpty() }.map { (enrollment, feeBreakdown) ->
            EnrollmentPaymentResponse(
                enrollmentId = enrollment.id.toString(),
                season = enrollment.activity.season,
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
            season = seasons.firstOrNull(),
            enrollments = enrollmentPayments,
            athleteFeeOverride = athleteFeeOverride,
            totalMonthlyFee = fees[seasons.firstOrNull()]?.total ?: BigDecimal.ZERO,
        )
    }

    private fun findAthlete(athleteId: UUID): Athlete = athleteRepository.findById(athleteId)
        .orElseThrow { NotFoundException(Messages.ATHLETE_NOT_FOUND.format(athleteId)) }

    // --- Fee Override Operations ---

    @Transactional
    fun setAthleteFeeOverride(athleteId: UUID, amount: BigDecimal, note: String?) {
        val athlete = findAthlete(athleteId)
        athlete.feeOverrideAmount = amount
        athlete.feeOverrideNote = note.trimToNull()
        athleteRepository.save(athlete)
    }

    @Transactional
    fun clearAthleteFeeOverride(athleteId: UUID) {
        val athlete = findAthlete(athleteId)
        athlete.feeOverrideAmount = null
        athlete.feeOverrideNote = null
        athleteRepository.save(athlete)
    }

    @Transactional
    fun setEnrollmentFeeOverride(enrollmentId: UUID, amount: BigDecimal, note: String?): UUID {
        val enrollment = enrollmentRepository.findById(enrollmentId)
            .orElseThrow { NotFoundException(Messages.ENROLLMENT_NOT_FOUND.format(enrollmentId)) }
        enrollment.feeOverrideAmount = amount
        enrollment.feeOverrideNote = note.trimToNull()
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
