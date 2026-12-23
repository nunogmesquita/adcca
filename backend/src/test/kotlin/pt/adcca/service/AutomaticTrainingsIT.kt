package pt.adcca.service

import java.math.BigDecimal
import java.time.DayOfWeek
import java.time.Instant
import java.time.LocalDate
import java.time.LocalTime
import java.time.temporal.TemporalAdjusters
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import pt.adcca.IntegrationTestBase
import pt.adcca.controller.dto.ScheduleSlotRequest
import pt.adcca.controller.dto.TeamEventRequest
import pt.adcca.model.Activity
import pt.adcca.model.Coach
import pt.adcca.model.ScheduleSlot
import pt.adcca.model.Season
import pt.adcca.model.SessionAttendance
import pt.adcca.model.Team
import pt.adcca.model.TeamEvent
import pt.adcca.model.enums.AttendanceStatus
import pt.adcca.model.enums.TeamEventType
import pt.adcca.model.enums.Weekday
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.SessionAttendanceRepository
import pt.adcca.repository.TeamEventRepository
import pt.adcca.repository.TeamRepository

/** Trainings that appear, and follow the schedule, without anyone asking. */
class AutomaticTrainingsIT : IntegrationTestBase() {

    @Autowired private lateinit var activityService: ActivityService
    @Autowired private lateinit var teamService: TeamService
    @Autowired private lateinit var calendarService: TeamCalendarService
    @Autowired private lateinit var catchUp: AutomaticTrainingsCatchUp
    @Autowired private lateinit var seasonRepository: SeasonRepository
    @Autowired private lateinit var activityRepository: ActivityRepository
    @Autowired private lateinit var teamRepository: TeamRepository
    @Autowired private lateinit var coachRepository: CoachRepository
    @Autowired private lateinit var eventRepository: TeamEventRepository
    @Autowired private lateinit var attendanceRepository: SessionAttendanceRepository

    // Next season, so every training is still to come whatever day the build runs.
    private val year = LocalDate.now().year + 1
    private val season = "$year/${year + 1}"
    private val friday = listOf(ScheduleSlot(Weekday.FRIDAY, "17:15", "18:15"))
    private lateinit var coach: Coach

    @BeforeEach
    fun seed() {
        seasonRepository.saveAndFlush(Season(name = season))
        coach = coachRepository.saveAndFlush(Coach(name = "Auto").apply { sports = listOf("Dança Criativa") })
    }

    @Test
    fun `a new activity has every training of the season, but on holidays`() {
        val start = LocalDate.of(year, 10, 4)
        val trainings = trainings(create(start = start))

        val fridays = generateSequence(start.with(TemporalAdjusters.nextOrSame(DayOfWeek.FRIDAY))) { it.plusWeeks(1) }
            .takeWhile { it <= LocalDate.of(year + 1, 7, 31) }.toList()
        val holidays = SeasonHolidays.of(season).map { it.startDate }.toSet()
        assertTrue(fridays.any { it in holidays }, "the test needs a Friday holiday (Sexta-feira Santa)")
        assertEquals(fridays.filter { it !in holidays }, trainings.map { day(it) })
        assertTrue(trainings.all { it.automatic && it.location == "Ginásio Pequeno" })
    }

    @Test
    fun `a second team gets its own, and an unchanged save adds nothing`() {
        val activity = create()
        val request = listOf(ScheduleSlotRequest("MONDAY", "10:00", "11:00"))
        val team = teamService.createTeam(activity.id!!, "Turma B", null, request)
        val before = trainingsOf(team)
        assertTrue(before.isNotEmpty() && before.all { day(it).dayOfWeek == DayOfWeek.MONDAY })

        teamService.updateTeam(team.id!!, "Turma C", null, request)
        assertEquals(before.map { it.id }, trainingsOf(team).map { it.id })

        teamService.updateTeam(team.id!!, "Turma C", null, null)
        assertTrue(trainingsOf(team).all { day(it).dayOfWeek == DayOfWeek.FRIDAY })
    }

    @Test
    fun `a new place and hour reach the trainings nobody touched`() {
        val activity = create()
        val team = teamOf(activity)
        val (edited, recorded, deleted, moved) = trainings(activity)
        edit(team, edited, notes = "Trazer fita")
        attendanceRepository.saveAndFlush(
            SessionAttendance(recorded.id!!, trialName = "Rita", status = AttendanceStatus.PRESENT),
        )
        calendarService.deleteEvent(team.id!!, deleted.id!!, coach.id!!)
        // Friday to Thursday: that Friday must not fill up again.
        edit(team, moved, daysEarlier = 1)

        update(activity, schedule = listOf(ScheduleSlot(Weekday.FRIDAY, "18:00", "19:00")), location = "Pavilhão")

        val after = trainings(activity)
        val byDay = after.groupBy { day(it) }
        assertEquals(listOf(LocalTime.of(17, 15)), byDay.getValue(day(edited)).map { time(it) })
        assertEquals(listOf(LocalTime.of(17, 15)), byDay.getValue(day(recorded)).map { time(it) })
        assertFalse(day(deleted) in byDay)
        assertFalse(day(moved) in byDay)
        assertEquals(listOf(LocalTime.of(17, 15)), byDay.getValue(day(moved).minusDays(1)).map { time(it) })
        val rest = after.filter { it.automatic && it.id != recorded.id }
        assertTrue(rest.isNotEmpty() && rest.all { time(it) == LocalTime.of(18, 0) && it.location == "Pavilhão" })
        assertEquals(1, attendanceRepository.findByEventId(recorded.id!!).size)
    }

    @Test
    fun `a later start date takes away the trainings before it`() {
        val activity = create()
        val start = LocalDate.of(year, 11, 2)
        update(activity, start = start)
        assertTrue(trainings(activity).none { day(it) < start })
    }

    @Test
    fun `a change of price touches no training`() {
        val activity = create()
        val before = trainings(activity).map { it.id to it.version }
        update(activity, price = BigDecimal("31.00"))
        assertEquals(before, trainings(activity).map { it.id to it.version })
    }

    @Test
    fun `past trainings never change`() {
        val activity = create()
        val team = teamOf(activity)
        val past = Instant.now().minusSeconds(A_WEEK)
        val old = eventRepository.saveAndFlush(
            TeamEvent(
                team.id!!,
                TeamEventType.TRAINING,
                startsAt = past,
                endsAt = past.plusSeconds(3600),
                scheduledStart = past,
                automatic = true,
            ),
        )
        update(activity, schedule = listOf(ScheduleSlot(Weekday.MONDAY, "18:00", "19:00")))
        assertTrue(eventRepository.existsById(old.id!!))
    }

    @Test
    fun `at start-up only the teams without trainings get theirs, once`() {
        val bare = activityRepository.saveAndFlush(activity("Sem treinos"))
        val without = teamRepository.saveAndFlush(Team(name = "Sem", activity = bare))
        val with = teamRepository.saveAndFlush(Team(name = "Com", activity = bare))
        val start = LocalDate.of(year, 10, 7).atTime(10, 0).atZone(CalendarRules.LISBON).toInstant()
        eventRepository.saveAndFlush(
            TeamEvent(with.id!!, TeamEventType.TRAINING, startsAt = start, endsAt = start.plusSeconds(3600)),
        )

        assertEquals(1, catchUp.catchUp())
        assertTrue(trainingsOf(without).size > 1)
        assertEquals(1, trainingsOf(with).size)
        assertEquals(0, catchUp.catchUp())
    }

    private fun activity(level: String) = Activity(
        sport = "Dança Criativa",
        level = level,
        season = season,
        schedule = friday,
        price = BigDecimal("30.00"),
        location = "Ginásio Pequeno",
        program = "Regular",
    )

    private fun create(start: LocalDate? = null): Activity = activityService.createActivity(
        season = season, sport = "Dança Criativa", level = "Turma A", schedule = friday, coachId = coach.id,
        price = BigDecimal("30.00"), location = "Ginásio Pequeno", program = "Regular", birthYears = listOf(2018),
        schoolYears = emptyList(), startDate = start, note = null, insuranceFee = null, annualEnrollmentFee = null,
    )

    private fun update(
        activity: Activity,
        schedule: List<ScheduleSlot> = friday,
        location: String = "Ginásio Pequeno",
        start: LocalDate? = null,
        price: BigDecimal = BigDecimal("30.00"),
    ) = activityService.updateActivity(
        id = activity.id!!, level = "Turma A", schedule = schedule, coachId = coach.id, price = price,
        location = location, program = "Regular", birthYears = listOf(2018), schoolYears = emptyList(),
        startDate = start, note = null, insuranceFee = null, annualEnrollmentFee = null,
    )

    private fun edit(team: Team, event: TeamEvent, notes: String? = null, daysEarlier: Long = 0) =
        calendarService.updateEvent(
            team.id!!,
            event.id!!,
            coach.id!!,
            TeamEventRequest(
                type = TeamEventType.TRAINING,
                startsAt = event.startsAt.atZone(CalendarRules.LISBON).minusDays(daysEarlier).toInstant(),
                endsAt = event.endsAt.atZone(CalendarRules.LISBON).minusDays(daysEarlier).toInstant(),
                location = event.location,
                notes = notes,
                version = event.version,
            ),
        )

    private fun teamOf(activity: Activity): Team = teamRepository.findByActivityIdWithDetails(activity.id!!).single()
    private fun trainings(activity: Activity) = trainingsOf(teamOf(activity))
    private fun trainingsOf(team: Team) =
        eventRepository.findByTeamIdAndTypeOrderByStartsAt(team.id!!, TeamEventType.TRAINING)

    private fun day(event: TeamEvent): LocalDate = LocalDate.ofInstant(event.startsAt, CalendarRules.LISBON)
    private fun time(event: TeamEvent): LocalTime = LocalTime.ofInstant(event.startsAt, CalendarRules.LISBON)

    private companion object {
        const val A_WEEK = 7 * 24 * 3600L
    }
}
