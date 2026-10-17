package pt.adcca.service

import java.time.DayOfWeek
import java.time.LocalDate
import kotlin.math.sqrt

/** How the training load of the last four weeks compares with the last week. */
enum class LoadFlag {
    /** The acute load is within the usual range of the chronic one. */
    OK,

    /** Last week was much heavier than the usual: more than 1.5 times. */
    HIGH,

    /** Last week was much lighter than the usual: less than 0.8 times. */
    LOW,

    /** Not enough recent load to say. */
    UNKNOWN,
}

data class AcuteChronic(
    /** Load of the last 7 days. */
    val acute: Int,
    /** Average weekly load of the last 28 days. */
    val chronicWeekly: Double,
    /** Acute over chronic; null when there is no chronic load. */
    val ratio: Double?,
    val flag: LoadFlag,
)

data class WeekLoad(val weekStart: LocalDate, val load: Int)

/**
 * The arithmetic of training load. Load is effort (0-10) times minutes, summed per day. All of it is
 * measured back from a reference day, so a week is the seven days ending on it.
 */
object PhysicalLoad {

    const val HIGH_RATIO = 1.5
    const val LOW_RATIO = 0.8
    private const val ACUTE_DAYS = 7
    private const val CHRONIC_DAYS = 28
    private const val CHRONIC_WEEKS = 4.0

    /** The load of each day, adding up sessions on the same day. */
    fun daily(entries: Collection<Pair<LocalDate, Int>>): Map<LocalDate, Int> =
        entries.groupBy({ it.first }, { it.second }).mapValues { (_, loads) -> loads.sum() }

    private fun sum(daily: Map<LocalDate, Int>, from: LocalDate, to: LocalDate): Int =
        daily.filterKeys { it in from..to }.values.sum()

    fun acuteChronic(daily: Map<LocalDate, Int>, reference: LocalDate): AcuteChronic {
        val acute = sum(daily, reference.minusDays(ACUTE_DAYS - 1L), reference)
        val chronicTotal = sum(daily, reference.minusDays(CHRONIC_DAYS - 1L), reference)
        val chronic = chronicTotal / CHRONIC_WEEKS
        val ratio = if (chronic > 0) acute / chronic else null
        val flag = when {
            ratio == null -> LoadFlag.UNKNOWN
            ratio > HIGH_RATIO -> LoadFlag.HIGH
            ratio < LOW_RATIO -> LoadFlag.LOW
            else -> LoadFlag.OK
        }
        return AcuteChronic(acute, chronic, ratio, flag)
    }

    /**
     * How uniform the last week was: the mean daily load over its standard deviation, with rest days
     * counting as zero. A high value means every day looked the same. Null when there is no variation
     * to divide by, i.e. no load at all or exactly the same load every day.
     */
    fun monotony(daily: Map<LocalDate, Int>, reference: LocalDate): Double? {
        val loads = (0 until ACUTE_DAYS).map { daily[reference.minusDays(it.toLong())] ?: 0 }
        val mean = loads.average()
        val deviation = sqrt(loads.sumOf { (it - mean) * (it - mean) } / loads.size)
        return if (deviation == 0.0) null else mean / deviation
    }

    /** Weekly load times monotony: heavy weeks that were also monotonous. */
    fun strain(acute: Int, monotony: Double?): Double? = monotony?.let { acute * it }

    /** The load of each of the last [weeks] weeks (Monday to Sunday), oldest first. */
    fun weekly(daily: Map<LocalDate, Int>, reference: LocalDate, weeks: Int): List<WeekLoad> {
        val thisMonday = reference.with(DayOfWeek.MONDAY)
        return (weeks - 1 downTo 0).map { back ->
            val monday = thisMonday.minusWeeks(back.toLong())
            WeekLoad(monday, sum(daily, monday, monday.plusDays(ACUTE_DAYS - 1L)))
        }
    }
}
