package pt.adcca.service

import java.math.BigDecimal
import java.math.RoundingMode
import java.time.YearMonth
import org.springframework.stereotype.Service
import pt.adcca.controller.dto.DiscountLineResponse
import pt.adcca.controller.dto.FeeBreakdownResponse
import pt.adcca.model.Activity
import pt.adcca.model.AssociationSettings
import pt.adcca.model.Athlete
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentStatus
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.service.DiscountResolver.BROTHER_DISCOUNT_KEY
import pt.adcca.service.DiscountResolver.COACH_SON_DISCOUNT_KEY
import pt.adcca.service.DiscountResolver.EDUCATOR_CHILD_DISCOUNT_KEY
import pt.adcca.service.DiscountResolver.MULTI_ACTIVITY_DISCOUNT_KEY

/**
 * What an athlete pays a month for their activities: each activity's price less the discounts the
 * athlete gets, or an activity's own fixed fee, or the athlete's fixed fee in place of them all. The
 * one place that knows these rules; the invoices and every screen that shows a monthly fee ask it.
 */
@Service
class MonthlyFeeService(
    private val athleteRepository: AthleteRepository,
    private val enrollmentRepository: EnrollmentRepository,
    private val coachChildRule: CoachChildRule,
    private val feeSuspensionService: FeeSuspensionService,
) {

    /**
     * Whether [enrollment]'s fee is owed for [month]: the month falls in its season's Sept-June
     * window (nothing in July and August) and the enrollment is not suspended.
     */
    fun isBillable(enrollment: Enrollment, month: YearMonth): Boolean =
        isInSeason(enrollment, month) && !feeSuspensionService.isEnrollmentSuspended(enrollment.id!!)

    /** Whether [month] falls in [enrollment]'s season's Sept-June billing window. */
    fun isInSeason(enrollment: Enrollment, month: YearMonth): Boolean =
        BillingCalendar.billingWindow(enrollment.activity.season).contains(month)

    /**
     * The athlete's fixed fee for [month]: owed once, whatever the number of activities, when at
     * least one of [enrollments] is billable that month. Null for an athlete without a fixed fee, and
     * for a fixed fee of 0, which means a free athlete.
     */
    fun fixedFeeFor(athlete: Athlete, enrollments: List<Enrollment>, month: YearMonth): BigDecimal? =
        athlete.feeOverrideAmount
            ?.takeIf { it.signum() > 0 && enrollments.any { enrollment -> isBillable(enrollment, month) } }

    /**
     * An activity's fee for [month] as the invoice bills it: prorated in the joining month, after the
     * athlete's discounts ([context]). Null when nothing is owed: off-season, or prorated to nothing.
     * Suspensions are the caller's to check, as it also leaves suspended activities out of other charges.
     */
    fun activityFeeFor(
        enrollment: Enrollment,
        month: YearMonth,
        settings: AssociationSettings,
        context: DiscountContext,
    ): ActivityCharge? {
        if (!isInSeason(enrollment, month)) return null
        val breakdown = computeFeeBreakdown(
            enrollment = enrollment,
            settings = settings,
            hasSibling = context.hasSibling,
            isCoachChild = context.isCoachChild,
            isEducatorChild = context.isEducatorChild,
            activeEnrollmentCount = context.activeEnrollmentCount,
            billingMonth = month,
        )
        val fee = breakdown.totalMonthlyFee
        if (fee <= BigDecimal.ZERO) return null
        // The fee before discounts and the discount apart, so the bill can show it.
        val beforeDiscount = (breakdown.billedBase ?: fee).max(fee)
        return ActivityCharge(amount = beforeDiscount, discount = beforeDiscount.subtract(fee))
    }

    /** The athlete's normal monthly fee in [season] (see the overload below); none before any season is active. */
    fun standardFee(athlete: Athlete, season: String?, settings: AssociationSettings): StandardFee =
        standardFee(athlete, activeEnrollments(athlete, season), settings)

    /** The same in each season the athlete has an activity in, by season: one is never added to another. */
    fun standardFees(athlete: Athlete, settings: AssociationSettings): Map<String, StandardFee> =
        activeEnrollments(athlete).groupBy { it.activity.season }
            .mapValues { (_, enrollments) -> standardFee(athlete, enrollments, settings) }

    /**
     * What a full month costs the athlete across [enrollments], all of one season, as the screens show
     * it: no proration and no suspensions, which only the invoice applies. [context] is who the discounts
     * go to; it defaults to the athlete's own.
     */
    fun standardFee(
        athlete: Athlete,
        enrollments: List<Enrollment>,
        settings: AssociationSettings,
        context: DiscountContext? = null,
    ): StandardFee {
        if (enrollments.isEmpty()) return StandardFee(athlete.feeOverrideAmount, activities = emptyList())
        val discounts = context ?: resolveDiscountContext(athlete, enrollments.first().activity.season, enrollments)
        return StandardFee(
            athleteFixedFee = athlete.feeOverrideAmount,
            activities = enrollments.map { enrollment ->
                ActivityFee(
                    enrollment,
                    computeFeeBreakdown(
                        enrollment = enrollment,
                        settings = settings,
                        hasSibling = discounts.hasSibling,
                        isCoachChild = discounts.isCoachChild,
                        isEducatorChild = discounts.isEducatorChild,
                        activeEnrollmentCount = discounts.activeEnrollmentCount,
                    ),
                )
            },
        )
    }

    /** What an activity the athlete is not in yet would add a month: its price less the athlete's discounts. */
    fun newActivityFee(activity: Activity, settings: AssociationSettings, context: DiscountContext): BigDecimal =
        discountedPrice(activity.price, discountLines(activity.price, appliedDiscounts(settings, context)))

    /**
     * The athlete's active enrolments in [season]. One stays active once its season is over, as that
     * season's record, so whatever is charged for a season must leave the others out.
     */
    fun activeEnrollments(athlete: Athlete, season: String?): List<Enrollment> =
        activeEnrollments(athlete).filter { it.activity.season == season }

    private fun activeEnrollments(athlete: Athlete): List<Enrollment> =
        enrollmentRepository.findByAthleteId(athlete.id!!).filter { it.status == EnrollmentStatus.ACTIVE }

    /**
     * Computes an enrollment's fee breakdown.
     *
     * When [billingMonth] is provided, the resulting [FeeBreakdownResponse.totalMonthlyFee] is
     * prorated for that month via [monthPercentage] (join-month tier or admin override, 100% for
     * later months, 0% before the first billed month). When [billingMonth] is null the
     * standard, un-prorated monthly fee is returned — this is what the payment-overview UI shows.
     */
    fun computeFeeBreakdown(
        enrollment: Enrollment,
        settings: AssociationSettings,
        hasSibling: Boolean,
        isCoachChild: Boolean,
        activeEnrollmentCount: Int,
        billingMonth: YearMonth? = null,
        isEducatorChild: Boolean = false,
    ): FeeBreakdownResponse {
        val monthPercentage = billingMonth?.let { monthPercentage(enrollment, it) } ?: HUNDRED_PERCENT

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

        val basePrice = enrollment.activity.price
        val context = DiscountContext(activeEnrollmentCount, hasSibling, isCoachChild, isEducatorChild)
        val discounts = discountLines(basePrice, appliedDiscounts(settings, context))
        val totalMonthlyFee = applyPercentage(discountedPrice(basePrice, discounts), monthPercentage)

        return FeeBreakdownResponse(
            basePrice = basePrice,
            discounts = discounts,
            totalMonthlyFee = totalMonthlyFee,
            billedBase = applyPercentage(basePrice, monthPercentage),
        )
    }

    /**
     * The proration percentage to apply to [enrollment]'s fee for [billingMonth]:
     * - the join month -> the admin override [Enrollment.joinMonthFeePercentage] if set, else the
     *   default tier from [BillingCalendar],
     * - any other month -> the [BillingCalendar] value (100% after the first billed month, 0% before).
     */
    fun monthPercentage(enrollment: Enrollment, billingMonth: YearMonth): BigDecimal {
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

    /**
     * The discounts the athlete gets on the monthly fee, as label and percentage, after the admin's
     * rules on which discounts stack.
     */
    fun appliedDiscounts(settings: AssociationSettings, context: DiscountContext): List<Pair<String, BigDecimal>> {
        val candidates = buildList {
            if (context.hasSibling) add(BROTHER_DISCOUNT_KEY to settings.siblingDiscount)
            if (context.activeEnrollmentCount > 1) add(MULTI_ACTIVITY_DISCOUNT_KEY to settings.multiActivityDiscount)
            if (context.isCoachChild) add(COACH_SON_DISCOUNT_KEY to settings.coachChildDiscount)
            // At 0% (not set by the admin) it is no discount at all, and no line on the bill.
            if (context.isEducatorChild && settings.educatorChildDiscount.signum() > 0) {
                add(EDUCATOR_CHILD_DISCOUNT_KEY to settings.educatorChildDiscount)
            }
        }
        return DiscountResolver.resolve(candidates, settings)
    }

    /**
     * Whether the athlete pays nothing at all: discounts adding up to 100% or more waive the season's
     * insurance and enrolment fee as well as the monthly fee.
     */
    fun waivesInitialFees(settings: AssociationSettings, context: DiscountContext): Boolean =
        appliedDiscounts(settings, context).sumOf { it.second } >= HUNDRED_PERCENT

    /** Which discounts the athlete is entitled to in [season], with these active [enrollments] in it. */
    fun resolveDiscountContext(athlete: Athlete, season: String, enrollments: List<Enrollment>): DiscountContext =
        DiscountContext(
            activeEnrollmentCount = enrollments.size,
            hasSibling = hasSiblingIn(season, athlete),
            isCoachChild = coachChildRule.applies(athlete.parent),
            isEducatorChild = athlete.isEducatorChild,
        )

    /** A brother or sister counts only with an activity in the season too, or a place on its waiting list. */
    private fun hasSiblingIn(season: String, athlete: Athlete): Boolean {
        val athletesOfParent = athleteRepository.findByParentIdAndDeletedAtIsNull(athlete.parent.id!!)
        val siblings = SiblingRule.siblingsOf(athlete, athletesOfParent)
        return siblings.isNotEmpty() && enrollmentRepository.existsLiveInSeason(siblings.map { it.id!! }, season)
    }

    private companion object {
        val HUNDRED_PERCENT: BigDecimal = BigDecimal("100")
    }
}

/**
 * An athlete's monthly fee in a season: the fixed fee the admin set for the athlete, if any, else the
 * activities' fees. Without an activity in it nothing is owed, a fixed fee included.
 */
data class StandardFee(
    val athleteFixedFee: BigDecimal?,
    val activities: List<ActivityFee>,
) {
    val total: BigDecimal
        get() = if (isEmpty) BigDecimal.ZERO else athleteFixedFee ?: activities.sumOf { it.breakdown.totalMonthlyFee }

    /** No activity: there is no fee to show at all. */
    val isEmpty: Boolean get() = activities.isEmpty()
}

/** An activity's monthly fee on an invoice: the amount before discounts and the discount off it. */
data class ActivityCharge(val amount: BigDecimal, val discount: BigDecimal)

data class ActivityFee(val enrollment: Enrollment, val breakdown: FeeBreakdownResponse)

data class DiscountContext(
    val activeEnrollmentCount: Int,
    val hasSibling: Boolean,
    val isCoachChild: Boolean,
    /** A son or daughter of an educator of the Colégio, by the athlete's own answer. */
    val isEducatorChild: Boolean = false,
)

/** Each discount as an amount off [price], rounded to the cent. */
fun discountLines(price: BigDecimal, discounts: List<Pair<String, BigDecimal>>): List<DiscountLineResponse> =
    discounts.map { (label, percentage) ->
        DiscountLineResponse(
            label = label,
            percentage = percentage,
            amount = price.multiply(percentage).divide(BigDecimal("100"), 2, RoundingMode.HALF_UP),
        )
    }

/** [price] less [discounts], never below zero. */
fun discountedPrice(price: BigDecimal, discounts: List<DiscountLineResponse>): BigDecimal =
    price.subtract(discounts.sumOf { it.amount }).max(BigDecimal.ZERO)
