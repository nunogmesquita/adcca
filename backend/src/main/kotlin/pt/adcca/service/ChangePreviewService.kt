package pt.adcca.service

import java.math.BigDecimal
import java.time.LocalDate
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.config.BusinessTime
import pt.adcca.controller.dto.ActivitySelectionRequest
import pt.adcca.controller.dto.AppliedDiscount
import pt.adcca.controller.dto.ChangePreviewResponse
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Activity
import pt.adcca.model.AssociationSettings
import pt.adcca.model.Athlete
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentStatus
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.SeasonRepository

/**
 * What a change of activities would cost, before the parent confirms it: the monthly fee before and
 * after, with the discounts the admin set (sibling, multi-activity, coach's child) and any fixed fee,
 * the share of this month the new activities pay, and how much the season's insurance and enrolment
 * fee go up. Discounts of 100% waive those two as well. A full activity is listed as waitlisted and
 * costs nothing yet.
 */
@Service
class ChangePreviewService(
    private val enrollmentRepository: EnrollmentRepository,
    private val activityRepository: ActivityRepository,
    private val seasonRepository: SeasonRepository,
    private val capacityHelper: CapacityHelper,
    private val athleteRepository: AthleteRepository,
    private val feeCalculationService: FeeCalculationService,
    private val settingsService: SettingsService,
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

        val athlete = athleteRepository.findById(athleteId)
            .orElseThrow { NotFoundException(Messages.ATHLETE_NOT_FOUND.format(athleteId)) }
        val settings = settingsService.getSettings()
        val before = feeCalculationService.resolveDiscountContext(athlete, live)
        val after = before.copy(activeEnrollmentCount = staying.size + joining.size)
        val discountsAfter = feeCalculationService.appliedDiscounts(settings, after)
        val waived = feeCalculationService.waivesInitialFees(settings, after)

        // What the season's one-time fees go up by: the highest activity's, once, as the invoices bill them.
        fun increase(feeOf: (Activity) -> BigDecimal?): BigDecimal {
            if (waived) return BigDecimal.ZERO
            val was = live.mapNotNull { feeOf(it.activity) }.maxOrNull() ?: BigDecimal.ZERO
            val will = (live.map { it.activity } + joining).mapNotNull(feeOf).maxOrNull() ?: BigDecimal.ZERO
            return (will - was).max(BigDecimal.ZERO)
        }

        return ChangePreviewResponse(
            monthlyBefore = monthly(athlete, live, emptyList(), settings, before),
            monthlyAfter = monthly(athlete, staying, joining, settings, after),
            joinMonthPercentage = BillingCalendar.prorationTier(start).percentage.toInt(),
            joinStartDate = start,
            enrollmentFeeIncrease = increase { it.annualEnrollmentFee },
            insuranceIncrease = increase { it.insuranceFee },
            initialFeesWaived = waived,
            discounts = if (athlete.feeOverrideAmount != null) {
                emptyList()
            } else {
                discountsAfter.map { (label, percentage) -> AppliedDiscount(label, percentage) }
            },
            waitlisted = waitlisted.map { "${it.sport} ${it.level}" },
        )
    }

    /**
     * The monthly fee as the invoice bills it: the athlete's fixed fee if the admin set one; otherwise
     * each enrollment at its own fixed fee or its price less discounts, and each new activity at its
     * price less discounts.
     */
    private fun monthly(
        athlete: Athlete,
        enrollments: List<Enrollment>,
        newActivities: List<Activity>,
        settings: AssociationSettings,
        context: DiscountContext,
    ): BigDecimal {
        athlete.feeOverrideAmount?.let { return it }
        val current = enrollments.sumOf {
            feeCalculationService.computeFeeBreakdown(
                enrollment = it,
                settings = settings,
                hasSibling = context.hasSibling,
                isCoachChild = context.isCoachChild,
                activeEnrollmentCount = context.activeEnrollmentCount,
            ).totalMonthlyFee
        }
        val discounts = feeCalculationService.appliedDiscounts(settings, context)
        return current + newActivities.sumOf { discountedPrice(it.price, discountLines(it.price, discounts)) }
    }
}
