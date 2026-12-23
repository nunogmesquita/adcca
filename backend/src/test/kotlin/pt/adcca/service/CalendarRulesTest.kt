package pt.adcca.service

import java.time.Instant
import java.time.LocalDate
import java.time.ZoneOffset
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import pt.adcca.model.ScheduleSlot
import pt.adcca.model.TeamEvent
import pt.adcca.model.enums.TeamEventType
import pt.adcca.model.enums.Weekday

class CalendarRulesTest {

    private val tuesdayAndThursday = listOf(
        ScheduleSlot(Weekday.TUESDAY, "18:00", "19:30"),
        ScheduleSlot(Weekday.THURSDAY, "18:00", "19:30"),
    )

    @Test
    fun `the training period runs from the first weekday of September to 31 July`() {
        // 1 Sep 2026 is a Tuesday; 1 Sep 2029 is a Saturday, so the first weekday is Monday the 3rd.
        assertEquals(
            CalendarRules.defaultTrainingPeriod("2026/2027"),
            LocalDate.of(2026, 9, 1) to LocalDate.of(2027, 7, 31),
        )
        assertEquals(LocalDate.of(2029, 9, 3), CalendarRules.defaultTrainingPeriod("2029/2030").first)
    }

    @Test
    fun `an activity's start date opens the period and 31 July still closes it`() {
        assertEquals(
            LocalDate.of(2026, 10, 13) to LocalDate.of(2027, 7, 31),
            CalendarRules.trainingPeriodOf("2026/2027", LocalDate.of(2026, 10, 13)),
        )
        // No start date, or one after the season, falls back to the season's own start.
        assertEquals(
            CalendarRules.defaultTrainingPeriod("2026/2027"),
            CalendarRules.trainingPeriodOf("2026/2027", null),
        )
        assertEquals(
            CalendarRules.defaultTrainingPeriod("2026/2027"),
            CalendarRules.trainingPeriodOf("2026/2027", LocalDate.of(2027, 9, 1)),
        )
    }

    @Test
    fun `a week of the schedule gives one training per slot, in Lisbon time`() {
        val planned = CalendarRules.plannedTrainings(
            LocalDate.of(2026, 10, 12), LocalDate.of(2026, 10, 18), tuesdayAndThursday,
        ) { false }
        // October is summer time (UTC+1): 18:00 in Lisbon is 17:00Z.
        assertEquals(
            listOf(Instant.parse("2026-10-13T17:00:00Z"), Instant.parse("2026-10-15T17:00:00Z")),
            planned.map { it.startsAt },
        )
        assertEquals(Instant.parse("2026-10-13T18:30:00Z"), planned[0].endsAt)
    }

    @Test
    fun `winter time moves the instant but not the clock time`() {
        val planned = CalendarRules.plannedTrainings(
            LocalDate.of(2026, 12, 15), LocalDate.of(2026, 12, 15), tuesdayAndThursday,
        ) { false }
        assertEquals(Instant.parse("2026-12-15T18:00:00Z"), planned.single().startsAt)
    }

    @Test
    fun `blackout days are skipped`() {
        val christmas = LocalDate.of(2026, 12, 22)..LocalDate.of(2027, 1, 2)
        val planned = CalendarRules.plannedTrainings(
            LocalDate.of(2026, 12, 14), LocalDate.of(2027, 1, 8), tuesdayAndThursday,
        ) { it in christmas }
        val days = planned.map { it.startsAt.atZone(CalendarRules.LISBON).toLocalDate() }
        assertTrue(days.none { it in christmas })
        assertEquals(LocalDate.of(2027, 1, 5), days.first { it.isAfter(LocalDate.of(2026, 12, 21)) })
    }

    @Test
    fun `an empty schedule or an inverted range plans nothing`() {
        assertEquals(0, CalendarRules.plannedTrainings(LocalDate.of(2026, 9, 1), LocalDate.of(2026, 9, 30), emptyList()) { false }.size)
        assertEquals(0, CalendarRules.plannedTrainings(LocalDate.of(2026, 9, 30), LocalDate.of(2026, 9, 1), tuesdayAndThursday) { false }.size)
    }

    @Test
    fun `UT numbers follow the date, whatever the order they are given in`() {
        fun training(day: Int) = TeamEvent(
            teamId = UUID.randomUUID(),
            type = TeamEventType.TRAINING,
            startsAt = Instant.parse("2026-10-%02dT17:00:00Z".format(day)),
            endsAt = Instant.parse("2026-10-%02dT18:00:00Z".format(day)),
        ).apply { id = UUID.randomUUID() }
        val third = training(20)
        val first = training(6)
        val second = training(13)

        val numbers = CalendarRules.utNumbers(listOf(third, first, second))

        assertEquals(mapOf(first.id to 1, second.id to 2, third.id to 3), numbers)
        // Deleting the first renumbers the rest.
        assertEquals(mapOf(second.id to 1, third.id to 2), CalendarRules.utNumbers(listOf(third, second)))
        assertEquals(ZoneOffset.UTC, ZoneOffset.UTC)
    }

    @Test
    fun `a taken start uses up that day's training, at its own time or the closest`() {
        val twiceAMonday = listOf(
            ScheduleSlot(Weekday.MONDAY, "10:00", "11:00"),
            ScheduleSlot(Weekday.MONDAY, "18:00", "19:00"),
        )
        val planned = CalendarRules.plannedTrainings(LocalDate.of(2026, 11, 2), LocalDate.of(2026, 11, 9), twiceAMonday) {
            false
        }
        fun starts(vararg taken: String) =
            CalendarRules.withoutTaken(planned, taken.map(Instant::parse)).map { it.startsAt.toString() }

        assertEquals(4, starts().size)
        // Exactly the evening one of the 2nd; then a time the schedule no longer has, closest to it.
        val rest = listOf("2026-11-02T10:00:00Z", "2026-11-09T10:00:00Z", "2026-11-09T18:00:00Z")
        assertEquals(rest, starts("2026-11-02T18:00:00Z"))
        assertEquals(rest, starts("2026-11-02T17:15:00Z"))
        // Another day's never counts.
        assertEquals(4, starts("2026-11-03T18:00:00Z").size)
    }
}
