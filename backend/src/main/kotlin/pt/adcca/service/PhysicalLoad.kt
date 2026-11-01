package pt.adcca.service

import java.time.DayOfWeek
import java.time.LocalDate
import kotlin.math.roundToInt
import kotlin.math.sqrt

data class WeekLoad(val weekStart: LocalDate, val load: Int)

/**
 * The arithmetic of training load. Load is effort (0-10) times minutes, summed per day. All of it is
 * measured back from a reference day, so a week is the seven days ending on it.
 */
object PhysicalLoad {

    private const val WEEK_DAYS = 7
    private const val PERCENT = 100.0

    /** The load of each day, adding up sessions on the same day. */
    fun daily(entries: Collection<Pair<LocalDate, Int>>): Map<LocalDate, Int> =
        entries.groupBy({ it.first }, { it.second }).mapValues { (_, loads) -> loads.sum() }

    private fun sum(daily: Map<LocalDate, Int>, from: LocalDate, to: LocalDate): Int =
        daily.filterKeys { it in from..to }.values.sum()

    /** The load of the seven days ending on [reference]. */
    fun weekLoad(daily: Map<LocalDate, Int>, reference: LocalDate): Int =
        sum(daily, reference.minusDays(WEEK_DAYS - 1L), reference)

    /** How much that load changed from the seven days before, in percent. Null with nothing to compare. */
    fun weekChangePercent(daily: Map<LocalDate, Int>, reference: LocalDate): Int? {
        val previous = weekLoad(daily, reference.minusDays(WEEK_DAYS.toLong()))
        if (previous == 0) return null
        return ((weekLoad(daily, reference) - previous) * PERCENT / previous).roundToInt()
    }

    /**
     * How uniform the last week was: the mean daily load over its standard deviation, with rest days
     * counting as zero. A high value means every day looked the same. Null when there is no variation
     * to divide by, i.e. no load at all or exactly the same load every day.
     */
    fun monotony(daily: Map<LocalDate, Int>, reference: LocalDate): Double? {
        val loads = (0 until WEEK_DAYS).map { daily[reference.minusDays(it.toLong())] ?: 0 }
        val mean = loads.average()
        val deviation = sqrt(loads.sumOf { (it - mean) * (it - mean) } / loads.size)
        return if (deviation == 0.0) null else mean / deviation
    }

    /** Weekly load times monotony: heavy weeks that were also monotonous. */
    fun strain(weekLoad: Int, monotony: Double?): Double? = monotony?.let { weekLoad * it }

    /** The load of each of the last [weeks] weeks (Monday to Sunday), oldest first. */
    fun weekly(daily: Map<LocalDate, Int>, reference: LocalDate, weeks: Int): List<WeekLoad> {
        val thisMonday = reference.with(DayOfWeek.MONDAY)
        return (weeks - 1 downTo 0).map { back ->
            val monday = thisMonday.minusWeeks(back.toLong())
            WeekLoad(monday, sum(daily, monday, monday.plusDays(WEEK_DAYS - 1L)))
        }
    }
}
