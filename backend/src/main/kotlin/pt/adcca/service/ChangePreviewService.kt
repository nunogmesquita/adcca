package pt.adcca.service

import java.math.BigDecimal
import java.time.LocalDate
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.config.BusinessTime
import pt.adcca.controller.dto.ActivitySelectionRequest
import pt.adcca.controller.dto.ChangePreviewResponse
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.model.EnrollmentStatus
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.SeasonRepository

/**
 * What a change of activities would cost, before the parent confirms it: the monthly fee before and
 * after (list prices, before discounts), the share of this month the new activities pay, and how much
 * the season's enrolment fee goes up. A full activity is listed as waitlisted and costs nothing yet.
 */
@Service
class ChangePreviewService(
    private val enrollmentRepository: EnrollmentRepository,
    private val activityRepository: ActivityRepository,
    private val seasonRepository: SeasonRepository,
    private val capacityHelper: CapacityHelper,
) {

    @Transactional(readOnly = true)
    fun preview(
        athleteId: UUID,
        selections: List<ActivitySelectionRequest>,
        removals: List<ActivitySelectionRequest>,
        today: LocalDate = LocalDate.now(BusinessTime.ZONE_ID),
    ): ChangePreviewResponse {
        val season = seasonRepository.findByIsActiveTrue().orElseThrow {
            BadRequestException(
                Messages.SEASON_NO_ACTIVE,
            )
        }.name
        val live = enrollmentRepository.findActiveOrWaitlistedByAthleteIdAndSeason(athleteId, season)
            .filter { it.status == EnrollmentStatus.ACTIVE }
        val removedKeys = removals.map { "${it.sport}::${it.level}" }.toSet()
        val staying = live.filter { "${it.activity.sport}::${it.activity.level}" !in removedKeys }
        val added = selections.mapNotNull { sel ->
            activityRepository.findBySeasonAndSportAndLevel(
                season = season,
                sport = sel.sport,
                level = sel.level,
            ).firstOrNull()
        }
        val (waitlisted, joining) = added.partition { activity ->
            val confirmed = enrollmentRepository.countByActivityIdAndStatus(activity.id!!, EnrollmentStatus.ACTIVE)
            val decision = capacityHelper.decide(confirmed, activity.maxAthletes, activity.waitlistEnabled)
            decision == CapacityDecision.WAITLIST
        }
        val start = joining.map { BillingCalendar.effectiveStartDate(it.startDate, today) }.maxOrNull() ?: today
        val feeBefore = live.mapNotNull { it.activity.annualEnrollmentFee }.maxOrNull() ?: BigDecimal.ZERO
        val fees = live.mapNotNull { it.activity.annualEnrollmentFee } + joining.mapNotNull { it.annualEnrollmentFee }
        val feeAfter = fees
            .maxOrNull() ?: BigDecimal.ZERO
        return ChangePreviewResponse(
            monthlyBefore = live.sumOf { it.activity.price },
            monthlyAfter = staying.sumOf { it.activity.price } + joining.sumOf { it.price },
            joinMonthPercentage = BillingCalendar.prorationTier(start).percentage.toInt(),
            joinStartDate = start,
            enrollmentFeeIncrease = (feeAfter - feeBefore).max(BigDecimal.ZERO),
            waitlisted = waitlisted.map { "${it.sport} ${it.level}" },
        )
    }
}
