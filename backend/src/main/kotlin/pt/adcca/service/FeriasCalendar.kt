package pt.adcca.service

import java.time.DayOfWeek
import java.time.LocalDate
import pt.adcca.model.FeriasDesportivasEdition

/**
 * The days of a Férias Desportivas edition the club runs: its weekdays, less the national holidays
 * and the days the admin marked closed. Only open days can be booked, and they alone decide whether
 * a week or the whole edition was booked in full.
 */
object FeriasCalendar {

    /** The national holidays that fall on a weekday between [from] and [to]. */
    fun holidays(from: LocalDate, to: LocalDate): List<Holiday> =
        (from.year..to.year).flatMap { PortugueseHolidays.of(it) }
            .filter { !it.date.isBefore(from) && !it.date.isAfter(to) && isWeekday(it.date) }

    fun holidays(edition: FeriasDesportivasEdition): List<Holiday> = holidays(edition.startDate, edition.endDate)

    fun closedDays(edition: FeriasDesportivasEdition): Set<LocalDate> =
        edition.dailyPrograms.filter { it.closed }.map { it.date }.toSet()

    /** Every weekday of the edition that is neither a holiday nor closed, in date order. */
    fun openDays(edition: FeriasDesportivasEdition): List<LocalDate> {
        val shut = holidays(edition).map { it.date }.toSet() + closedDays(edition)
        return generateSequence(edition.startDate) { it.plusDays(1) }
            .takeWhile { !it.isAfter(edition.endDate) }
            .filter { isWeekday(it) && it !in shut }
            .toList()
    }

    private fun isWeekday(day: LocalDate) = day.dayOfWeek != DayOfWeek.SATURDAY && day.dayOfWeek != DayOfWeek.SUNDAY
}
