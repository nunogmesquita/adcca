package pt.adcca.service

import java.time.DayOfWeek
import java.time.Duration
import java.time.Instant
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId
import java.util.UUID
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.model.ScheduleSlot
import pt.adcca.model.TeamEvent

/** A training session as the schedule says it should happen. */
data class PlannedTraining(val startsAt: Instant, val endsAt: Instant)

/** How a team's calendar is started and numbered. */
object CalendarRules {

    val LISBON: ZoneId = ZoneId.of("Europe/Lisbon")

    private const val SEPTEMBER = 9
    private const val JULY = 7
    private const val LAST_DAY_OF_JULY = 31
    private val SEASON_NAME = Regex("^(\\d{4})/(\\d{4})$")

    /** 2026 for "2026/2027". */
    fun seasonStartYear(season: String): Int {
        val match = SEASON_NAME.matchEntire(season)
        val years = match?.destructured?.toList()?.map { it.toInt() }
        if (years == null || years[1] != years[0] + 1) {
            throw BadRequestException(Messages.SEASON_NAME_INVALID.format(season))
        }
        return years[0]
    }

    /** From the first weekday of September to 31 July, for a season like "2026/2027". */
    fun defaultTrainingPeriod(season: String): Pair<LocalDate, LocalDate> {
        val year = seasonStartYear(season)
        var start = LocalDate.of(year, SEPTEMBER, 1)
        while (start.dayOfWeek == DayOfWeek.SATURDAY || start.dayOfWeek == DayOfWeek.SUNDAY) {
            start = start.plusDays(1)
        }
        return start to LocalDate.of(year + 1, JULY, LAST_DAY_OF_JULY)
    }

    /**
     * A team's training period when the coach has not changed it: from the activity's start date (the
     * first training is the first scheduled day from then) to 31 July, as for the season. An activity
     * with no start date, or one that starts after the season ends, begins as the season does.
     */
    fun trainingPeriodOf(season: String, activityStart: LocalDate?): Pair<LocalDate, LocalDate> {
        val (seasonStart, end) = defaultTrainingPeriod(season)
        val start = activityStart?.takeIf { !it.isAfter(end) } ?: seasonStart
        return start to end
    }

    /**
     * Every training the [schedule] gives between [from] and [to], skipping the days [isBlackout]
     * says nobody trains. Times are read in Lisbon time.
     */
    fun plannedTrainings(
        from: LocalDate,
        to: LocalDate,
        schedule: List<ScheduleSlot>,
        isBlackout: (LocalDate) -> Boolean,
    ): List<PlannedTraining> {
        val slotsByDay = schedule.groupBy { DayOfWeek.valueOf(it.weekday.name) }
        return generateSequence(from) { it.plusDays(1) }
            .takeWhile { !it.isAfter(to) }
            .filter { !isBlackout(it) }
            .flatMap { date ->
                slotsByDay[date.dayOfWeek].orEmpty().map { slot ->
                    PlannedTraining(
                        startsAt = date.atTime(LocalTime.parse(slot.startTime)).atZone(LISBON).toInstant(),
                        endsAt = date.atTime(LocalTime.parse(slot.endTime)).atZone(LISBON).toInstant(),
                    )
                }
            }
            .toList()
    }

    /**
     * [planned] less one training for each of the [taken] starts on the same day: the one at that
     * very time, else the closest. So a training a coach moved or deleted on a Friday still counts
     * as that Friday's after the schedule moves to another hour.
     */
    fun withoutTaken(planned: List<PlannedTraining>, taken: Collection<Instant>): List<PlannedTraining> {
        val takenByDay = taken.groupBy { LocalDate.ofInstant(it, LISBON) }
        return planned.groupBy { LocalDate.ofInstant(it.startsAt, LISBON) }.flatMap { (day, slots) ->
            val (exact, others) = takenByDay[day].orEmpty().partition { start -> slots.any { it.startsAt == start } }
            val left = slots.filterTo(mutableListOf()) { it.startsAt !in exact }
            others.forEach { start ->
                left.minByOrNull { Duration.between(it.startsAt, start).abs() }?.let(left::remove)
            }
            left
        }
    }

    /** UT numbers: 1, 2, 3... in date order among the given training events. */
    fun utNumbers(trainings: List<TeamEvent>): Map<UUID, Int> =
        trainings.sortedBy { it.startsAt }.mapIndexed { index, event -> event.id!! to index + 1 }.toMap()
}
