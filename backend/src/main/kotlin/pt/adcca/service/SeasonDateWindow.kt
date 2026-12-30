package pt.adcca.service

import java.time.LocalDate
import java.time.Month
import java.time.MonthDay
import java.time.YearMonth
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages

/**
 * The club's one rule for which dates a season owns: a season named "YYYY/YYYY" (e.g. "2025/2026")
 * runs from 1 August of the first year to 31 July of the second. The season turns over on 1 August,
 * so an August 2026 entry belongs to 2026/2027 everywhere: the financial report, the equipment list,
 * the parent portal and the agenda (the frontend's `seasonBounds` says the same).
 *
 * Consecutive seasons are contiguous, so every date falls in exactly one season, by its date alone,
 * whichever season is "active". Training (September to July) and billing (September to June) are
 * narrower periods inside the season; see [CalendarRules] and [BillingCalendar].
 */
object SeasonDateWindow {

    /** The first day of a season, in its first year. */
    val START: MonthDay = MonthDay.of(Month.AUGUST, 1)

    /** The last day of a season, in its second year. */
    val END: MonthDay = MonthDay.of(Month.JULY, Month.JULY.maxLength())

    private val SEASON_NAME_REGEX = Regex("""(\d{4})/(\d{4})""")

    /**
     * @return the [startDate, endDate] window for [seasonName].
     * @throws BadRequestException if the name is not in the YYYY/YYYY format or the years are not consecutive.
     */
    fun resolve(seasonName: String): Pair<LocalDate, LocalDate> {
        val match = SEASON_NAME_REGEX.matchEntire(seasonName.trim())
            ?: throw BadRequestException(Messages.SEASON_INVALID_FORMAT)

        val firstYear = match.groupValues[1].toInt()
        val secondYear = match.groupValues[2].toInt()
        if (secondYear != firstYear + 1) {
            throw BadRequestException(Messages.SEASON_INVALID_FORMAT)
        }

        return START.atYear(firstYear) to END.atYear(secondYear)
    }

    /** The first year of the season [date] falls in: 2026 for any day from 1 Aug 2026 to 31 Jul 2027. */
    fun startYearOf(date: LocalDate): Int = if (date.isBefore(START.atYear(date.year))) date.year - 1 else date.year

    /** The name of the season [date] falls in ("2026/2027"). */
    fun seasonOf(date: LocalDate): String = startYearOf(date).let { "$it/${it + 1}" }

    /** The name of the season [month] falls in, whole months being in one season. */
    fun seasonOf(month: YearMonth): String = seasonOf(month.atDay(1))
}
