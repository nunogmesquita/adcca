package pt.adcca.service.athleteactivities

import java.math.BigDecimal
import java.time.Clock
import java.time.LocalDate
import java.time.YearMonth
import org.springframework.stereotype.Component
import pt.adcca.controller.dto.ActivityChangeCost
import pt.adcca.controller.dto.FirstMonthCharge
import pt.adcca.controller.dto.FixedFee
import pt.adcca.model.Activity
import pt.adcca.model.AssociationSettings
import pt.adcca.model.Athlete
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.LineItemType
import pt.adcca.repository.InvoiceLineItemRepository
import pt.adcca.repository.InvoiceRepository
import pt.adcca.service.BillingCalendar
import pt.adcca.service.FeeSuspensionService
import pt.adcca.service.MonthlyFeeService
import pt.adcca.service.SettingsService

/**
 * What a change of activities costs, for the dialog that confirms it. It follows what the invoices bill
 * (InvoiceGenerationService): a place the athlete already had is billed on, at the new value from the
 * first month not billed yet; a new one pays its share of the first month and what the season's insurance
 * and enrolment fee go up by, on an invoice of its own when this month's have already gone.
 */
@Component
class ActivityChangePricing(
    private val monthlyFeeService: MonthlyFeeService,
    private val settingsService: SettingsService,
    private val feeSuspensionService: FeeSuspensionService,
    private val invoiceLineItemRepository: InvoiceLineItemRepository,
    private val invoiceRepository: InvoiceRepository,
    private val clock: Clock,
) {

    fun costOf(plan: ActivityChangePlan): ActivityChangeCost {
        val athlete = plan.athlete
        val settings = settingsService.getSettings()
        val before = monthlyFeeService.activeEnrollments(athlete, plan.target.season)
        val monthlyBefore = monthly(athlete, before, settings)
        // Waiting costs nothing: the fee stays as it is until there is a place.
        if (plan.waitlisted) return ActivityChangeCost(monthlyBefore, monthlyBefore)

        val today = LocalDate.now(clock)
        val leaving = (plan.ended + listOfNotNull(plan.moved)).map { it.id }.toSet()
        val staying = before.filter { it.id !in leaving }
        val place = resultOf(plan, today)
        val cost = ActivityChangeCost(
            monthlyBefore = monthlyBefore,
            monthlyAfter = monthly(athlete, staying + place, settings),
            fixedFee = when {
                athlete.feeOverrideAmount != null -> FixedFee.ATHLETE
                place.feeOverrideAmount != null -> FixedFee.ACTIVITY
                else -> null
            },
        )
        if (isSuspended(plan, today)) return cost.copy(suspended = true)
        val change = Change(athlete, staying, place, settings, today)
        val billed = if (plan.keepsPlace) billedOn(cost, plan.moved!!, change) else billedAnew(cost, change)
        val increase = change.initialFees(change.after) - change.initialFees(before)
        return billed.copy(initialFees = increase.max(BigDecimal.ZERO))
    }

    /** The monthly fee now, and once the athlete is no longer in [enrollment]. */
    fun withAndWithout(enrollment: Enrollment): Pair<BigDecimal, BigDecimal> {
        val athlete = enrollment.athlete
        val settings = settingsService.getSettings()
        val active = monthlyFeeService.activeEnrollments(athlete, enrollment.activity.season)
        return monthly(athlete, active, settings) to
            monthly(athlete, active.filter { it.id != enrollment.id }, settings)
    }

    /** A full month for the athlete in these [enrollments], all of one season. */
    private fun monthly(
        athlete: Athlete,
        enrollments: List<Enrollment>,
        settings: AssociationSettings,
    ): BigDecimal =
        if (enrollments.isEmpty()) {
            BigDecimal.ZERO
        } else {
            monthlyFeeService.standardFee(athlete, enrollments, settings).total
        }

    /** The enrolment in the new activity as the change leaves it; only to work out its fees, never saved. */
    private fun resultOf(plan: ActivityChangePlan, today: LocalDate): Enrollment {
        val submission = plan.moved?.submission
            ?: EnrollmentSubmission(plan.athlete, plan.athlete.parent, plan.target.season)
        return plan.newEnrollment(submission, today)
    }

    private fun isSuspended(plan: ActivityChangePlan, today: LocalDate): Boolean =
        feeSuspensionService.isParentSuspended(plan.athlete.parent.id!!, today) ||
            feeSuspensionService.isAthleteSuspended(plan.athlete.id!!, today) ||
            plan.moved?.let { feeSuspensionService.isEnrollmentSuspended(it.id!!, today) } == true

    /** [moved] is billed on: this month stays as it was if it is already billed. */
    private fun billedOn(cost: ActivityChangeCost, moved: Enrollment, change: Change): ActivityChangeCost {
        val month = change.month.toString()
        val billed = moved.id in invoiceLineItemRepository.enrollmentsBilledFor(change.parentId, month)
        val closed = billed || invoiceRepository.findLiveRegular(change.parentId, month) != null
        val from = change.firstBilledMonth(if (closed) change.month.plusMonths(1) else change.month)
        return cost.copy(billedFrom = from?.toString(), alreadyBilledMonth = month.takeIf { billed })
    }

    /** A new place, billed from its first month, with an invoice of its own when this month's have gone. */
    private fun billedAnew(cost: ActivityChangeCost, change: Change): ActivityChangeCost {
        val first = if (cost.fixedFee == FixedFee.ATHLETE) firstFixedFee(change) else firstFee(change)
        val dueNow = first?.month == change.month.toString() || change.initialFees(listOf(change.place)).signum() > 0
        val runIsPast = change.today.dayOfMonth >= change.settings.paymentDayOfMonth
        return cost.copy(
            billedFrom = first?.month,
            firstMonth = first,
            invoicedToday = dueNow && runIsPast && monthlyFeeService.isInSeason(change.place, change.month),
        )
    }

    private fun firstFee(change: Change): FirstMonthCharge? {
        val month = change.firstBilledMonth(change.month) ?: return null
        val context = monthlyFeeService.resolveDiscountContext(change.athlete, change.after)
        val charge = monthlyFeeService.activityFeeFor(change.place, month, change.settings, context)
        return FirstMonthCharge(
            month = month.toString(),
            amount = charge?.let { it.amount - it.discount } ?: BigDecimal.ZERO,
            percentage = monthlyFeeService.monthPercentage(change.place, month).toInt(),
        )
    }

    /** The athlete's fixed fee covers every activity, so it only starts with the season's first one. */
    private fun firstFixedFee(change: Change): FirstMonthCharge? {
        val alreadyBilled = change.athlete.id in
            invoiceLineItemRepository.fixedFeesBilledFor(change.parentId, change.month.toString())
        val window = BillingCalendar.billingWindow(change.place.activity.season)
        val month = maxOf(if (alreadyBilled) change.month.plusMonths(1) else change.month, window.start)
        val fee = change.athlete.feeOverrideAmount!!
        val covered = monthlyFeeService.fixedFeeFor(change.athlete, change.staying, month) != null
        if (covered || fee.signum() == 0 || !window.contains(month)) return null
        return FirstMonthCharge(month.toString(), fee, percentage = FULL_MONTH)
    }

    private inner class Change(
        val athlete: Athlete,
        /** The athlete's other enrolments in [place]'s season. */
        val staying: List<Enrollment>,
        val place: Enrollment,
        val settings: AssociationSettings,
        val today: LocalDate,
    ) {
        val parentId = athlete.parent.id!!
        val month: YearMonth = YearMonth.from(today)
        val after = staying + place

        /** The first month from [earliest] on that [place] is billed; null when the season has none left. */
        fun firstBilledMonth(earliest: YearMonth): YearMonth? {
            val window = BillingCalendar.billingWindow(place.activity.season)
            return maxOf(earliest, window.start, BillingCalendar.firstBilledMonth(place.effectiveStartDate))
                .takeIf { window.contains(it) }
        }

        /** What [enrollments] still owe of the season's insurance and enrolment fee: the dearest of each, once. */
        fun initialFees(enrollments: List<Enrollment>): BigDecimal {
            val context = monthlyFeeService.resolveDiscountContext(athlete, after)
            if (athlete.feeOverrideAmount == null && monthlyFeeService.waivesInitialFees(settings, context)) {
                return BigDecimal.ZERO
            }
            fun owed(type: LineItemType, feeOf: (Activity) -> BigDecimal?): BigDecimal {
                val dearest = enrollments.mapNotNull { feeOf(it.activity) }.maxOrNull() ?: return BigDecimal.ZERO
                val charged = invoiceLineItemRepository.sumSeasonCharge(athlete.id!!, place.activity.season, type)
                return (dearest - charged).max(BigDecimal.ZERO)
            }
            return owed(LineItemType.INSURANCE) { it.insuranceFee } +
                owed(LineItemType.ENROLLMENT_FEE) { it.annualEnrollmentFee }
        }
    }

    private companion object {
        const val FULL_MONTH = 100
    }
}
