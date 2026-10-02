package pt.adcca.service

import java.math.BigDecimal
import java.time.LocalDate
import java.time.YearMonth

/**
 * Proration tier for the month an enrollment joins ("join month").
 *
 * The tier is decided by the day-of-month of the effective start date:
 * - [FULL]        day <= 9  -> the join month is billed at 100%
 * - [HALF]        day 10-20 -> the join month is billed at 50%
 * - [NEXT_MONTH]  day >= 21 -> the join month is not billed; billing starts the next month at 100%
 */
enum class ProrationTier(val percentage: BigDecimal) {
    FULL(BigDecimal("100")),
    HALF(BigDecimal("50")),
    NEXT_MONTH(BigDecimal.ZERO),
}

/**
 * Pure, side-effect-free billing calendar logic.
 *
 * Two responsibilities:
 * 1. Derive the September -> June billing window from a `yyyy/yyyy` season name.
 *    A season "2025/2026" runs from 1 Sep 2025 to 30 Jun 2026 (inclusive).
 * 2. Compute the join-month proration tier and the first billed month from an
 *    effective start date (the later of the activity start date and the enrollment date).
 */
object BillingCalendar {

    private val SEASON_NAME_FORMAT = Regex("""(\d{4})/(\d{4})""")

    private const val FULL_MONTH_MAX_DAY = 9
    private const val HALF_MONTH_MAX_DAY = 20

    private const val SEPTEMBER = 9
    private const val JUNE = 6

    /** Inclusive billing window of a season, e.g. 2025-09 .. 2026-06. */
    data class BillingWindow(val start: YearMonth, val end: YearMonth) {
        fun contains(month: YearMonth): Boolean = !month.isBefore(start) && !month.isAfter(end)
    }

    /**
     * Derives the inclusive Sep->Jun billing window from a `yyyy/yyyy` season name.
     * @throws IllegalArgumentException if the name does not match `yyyy/yyyy`.
     */
    fun billingWindow(seasonName: String): BillingWindow {
        val match = SEASON_NAME_FORMAT.matchEntire(seasonName)
            ?: throw IllegalArgumentException("Invalid season name: $seasonName")
        val firstYear = match.groupValues[1].toInt()
        val secondYear = match.groupValues[2].toInt()
        return BillingWindow(
            start = YearMonth.of(firstYear, SEPTEMBER),
            end = YearMonth.of(secondYear, JUNE),
        )
    }

    /** The September in which a season's initial (one-time) fees are billed. */
    fun septemberOf(seasonName: String): YearMonth = billingWindow(seasonName).start

    /**
     * The effective start date for billing an enrollment: the later of the activity's start date
     * (if set) and the date the enrollment became active ([enrollmentDate]). An athlete is never
     * billed for time before they enrolled, nor before the activity has started.
     */
    fun effectiveStartDate(activityStartDate: LocalDate?, enrollmentDate: LocalDate): LocalDate =
        if (activityStartDate != null && activityStartDate.isAfter(enrollmentDate)) {
            activityStartDate
        } else {
            enrollmentDate
        }

    /**
     * The proration tier for the join month, decided by the day-of-month of [effectiveStart].
     */
    fun prorationTier(effectiveStart: LocalDate): ProrationTier = when {
        effectiveStart.dayOfMonth <= FULL_MONTH_MAX_DAY -> ProrationTier.FULL
        effectiveStart.dayOfMonth <= HALF_MONTH_MAX_DAY -> ProrationTier.HALF
        else -> ProrationTier.NEXT_MONTH
    }

    /**
     * The first month that is actually billed for an enrollment, given its effective start.
     * For [ProrationTier.NEXT_MONTH] this is the month after the effective start; otherwise it is
     * the effective start's own month.
     */
    fun firstBilledMonth(effectiveStart: LocalDate): YearMonth {
        val startMonth = YearMonth.from(effectiveStart)
        return if (prorationTier(effectiveStart) == ProrationTier.NEXT_MONTH) {
            startMonth.plusMonths(1)
        } else {
            startMonth
        }
    }

    /**
     * True when [month] is the join month for the given [effectiveStart] — the first billed month,
     * whose fee may be prorated below 100%. For a [ProrationTier.NEXT_MONTH] start the effective
     * start month is skipped entirely, so the first billed month is already a full month and there
     * is no fractional join month.
     */
    fun isJoinMonth(effectiveStart: LocalDate, month: YearMonth): Boolean =
        prorationTier(effectiveStart) != ProrationTier.NEXT_MONTH &&
            YearMonth.from(effectiveStart) == month

    /**
     * The proration percentage to apply to [month]'s monthly fee for an enrollment with the given
     * [effectiveStart]:
     * - for a FULL/HALF start, the effective start month uses the [prorationTier] percentage,
     * - for a NEXT_MONTH start, the effective start month is not billed (0%) and billing begins the
     *   next month,
     * - any month at or after the first billed month (other than a fractional join month) bills 100%,
     * - any month before the first billed month is not billed (0%).
     */
    fun monthPercentage(effectiveStart: LocalDate, month: YearMonth): BigDecimal {
        val firstBilled = firstBilledMonth(effectiveStart)
        return when {
            month.isBefore(firstBilled) -> BigDecimal.ZERO
            isJoinMonth(effectiveStart, month) -> prorationTier(effectiveStart).percentage
            else -> BigDecimal("100")
        }
    }
}
