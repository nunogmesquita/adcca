package pt.adcca.controller

import java.math.BigDecimal
import java.time.LocalDate
import java.time.ZoneId
import java.time.temporal.ChronoUnit
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.security.core.authority.SimpleGrantedAuthority
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt
import org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.setup.DefaultMockMvcBuilder
import org.springframework.test.web.servlet.setup.MockMvcBuilders
import org.springframework.web.context.WebApplicationContext
import pt.adcca.IntegrationTestBase
import pt.adcca.model.Activity
import pt.adcca.model.Athlete
import pt.adcca.model.AthleteInjury
import pt.adcca.model.AthleteMeasurement
import pt.adcca.model.CallUp
import pt.adcca.model.CalledUpPlayer
import pt.adcca.model.GameEffort
import pt.adcca.model.GameEffortId
import pt.adcca.model.Coach
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.GameDetails
import pt.adcca.model.Parent
import pt.adcca.model.Season
import pt.adcca.model.SessionAttendance
import pt.adcca.model.Team
import pt.adcca.model.TrainingBlock
import pt.adcca.model.TeamAthlete
import pt.adcca.model.TeamAthleteId
import pt.adcca.model.TeamEvent
import pt.adcca.model.enums.AttendanceStatus
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.HomeAway
import pt.adcca.model.enums.ParentRelation
import pt.adcca.model.enums.MeasurementKind
import pt.adcca.model.enums.MeasurementSource
import pt.adcca.model.enums.TeamEventType
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.AthleteInjuryRepository
import pt.adcca.repository.AthleteMeasurementRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.CallUpRepository
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.GameDetailsRepository
import pt.adcca.repository.GameEffortRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.SessionAttendanceRepository
import pt.adcca.repository.TeamEventRepository
import pt.adcca.repository.TeamRepository
import pt.adcca.repository.TrainingBlockRepository

/** The coach's dashboard to-dos, worked out live from what has and has not been done. */
class CoachTodoIT : IntegrationTestBase() {

    @Autowired private lateinit var context: WebApplicationContext
    @Autowired private lateinit var seasonRepository: SeasonRepository
    @Autowired private lateinit var coachRepository: CoachRepository
    @Autowired private lateinit var activityRepository: ActivityRepository
    @Autowired private lateinit var parentRepository: ParentRepository
    @Autowired private lateinit var athleteRepository: AthleteRepository
    @Autowired private lateinit var submissionRepository: EnrollmentSubmissionRepository
    @Autowired private lateinit var teamRepository: TeamRepository
    @Autowired private lateinit var eventRepository: TeamEventRepository
    @Autowired private lateinit var attendanceRepository: SessionAttendanceRepository
    @Autowired private lateinit var callUpRepository: CallUpRepository
    @Autowired private lateinit var gameRepository: GameDetailsRepository
    @Autowired private lateinit var injuryRepository: AthleteInjuryRepository
    @Autowired private lateinit var blockRepository: TrainingBlockRepository
    @Autowired private lateinit var measurementRepository: AthleteMeasurementRepository
    @Autowired private lateinit var effortRepository: GameEffortRepository

    private lateinit var mvc: MockMvc
    private lateinit var me: Coach
    private lateinit var team: Team
    private lateinit var foreign: Team
    private lateinit var ana: Athlete

    private val coachJwt = jwt().authorities(SimpleGrantedAuthority("ROLE_COACH"))
    private val lisbon = ZoneId.of("Europe/Lisbon")
    private val today = LocalDate.now(lisbon)

    @BeforeEach
    fun seed() {
        mvc = MockMvcBuilders.webAppContextSetup(context).apply<DefaultMockMvcBuilder>(springSecurity()).build()
        coachRepository.findAll().forEach {
            it.cognitoSub = null
            coachRepository.save(it)
        }
        seasonRepository.findAll().forEach {
            it.isActive = false
            seasonRepository.save(it)
        }
        seasonRepository.saveAndFlush(seasonRepository.findByName(SEASON).orElseGet { Season(name = SEASON) }.apply { isActive = true })
        me = coachRepository.save(
            Coach(name = "Todo Me").apply {
                cognitoSub = "todo-sub"
                profileCompletedAt = java.time.Instant.now()
            },
        )
        val activity = activityRepository.save(activity("INICIADOS"))
        ana = enrol("Ana", activity)
        team = teamOf("Iniciados A", activity, me, ana)
        foreign = teamOf("Juvenis", activityRepository.save(activity("JUVENIS")), coachRepository.save(Coach(name = "Other")))
    }

    private fun at(daysFromToday: Long, of: Team, type: TeamEventType) =
        today.plusDays(daysFromToday).atTime(18, 0).atZone(lisbon).toInstant().let {
            eventRepository.saveAndFlush(TeamEvent(of.id!!, type, null, it, it.plus(90, ChronoUnit.MINUTES)))
        }

    private fun todos() = mvc.get("/api/v1/coach/todos") { with(coachJwt) }

    @Test
    fun `a past training without attendance is a to-do until attendance is taken`() {
        val training = at(-1, team, TeamEventType.TRAINING)
        todos().andExpect {
            status { isOk() }
            jsonPath("$[?(@.type=='ATTENDANCE_MISSING')].eventId") { value(training.id.toString()) }
            jsonPath("$[?(@.type=='ATTENDANCE_MISSING')].teamName") { value("Iniciados A") }
        }
        attendanceRepository.saveAndFlush(SessionAttendance(eventId = training.id!!, athleteId = ana.id, status = AttendanceStatus.PRESENT))
        todos().andExpect { jsonPath("$[?(@.type=='ATTENDANCE_MISSING')]") { isEmpty() } }
    }

    @Test
    fun `old and future trainings are not asked for`() {
        at(-90, team, TeamEventType.TRAINING)
        at(2, team, TeamEventType.TRAINING)
        todos().andExpect { jsonPath("$[?(@.type=='ATTENDANCE_MISSING')]") { isEmpty() } }
    }

    @Test
    fun `a game in the next week needs a call-up`() {
        val game = at(3, team, TeamEventType.GAME)
        gameRepository.saveAndFlush(GameDetails(game.id!!, HomeAway.HOME, "Rivais"))
        at(10, team, TeamEventType.GAME).also { gameRepository.saveAndFlush(GameDetails(it.id!!, HomeAway.AWAY, "Longe")) }
        todos().andExpect {
            jsonPath("$[?(@.type=='CALL_UP_MISSING')].eventId") { value(game.id.toString()) }
        }
        callUpRepository.saveAndFlush(CallUp(game.id!!))
        todos().andExpect { jsonPath("$[?(@.type=='CALL_UP_MISSING')]") { isEmpty() } }
    }

    @Test
    fun `a played game without a result is a to-do until the result is in`() {
        val game = at(-2, team, TeamEventType.GAME)
        val details = gameRepository.saveAndFlush(GameDetails(game.id!!, HomeAway.HOME, "Rivais"))
        todos().andExpect { jsonPath("$[?(@.type=='RESULT_MISSING')].eventId") { value(game.id.toString()) } }
        details.goalsFor = 3
        details.goalsAgainst = 1
        gameRepository.saveAndFlush(details)
        todos().andExpect { jsonPath("$[?(@.type=='RESULT_MISSING')]") { isEmpty() } }
    }

    @Test
    fun `an open injury of the squad is a to-do`() {
        injuryRepository.saveAndFlush(AthleteInjury(athleteId = ana.id!!, startedOn = today.minusDays(2)))
        todos().andExpect {
            jsonPath("$[?(@.type=='INJURY_OPEN')].athleteName") { value("Ana") }
            jsonPath("$[?(@.type=='INJURY_OPEN')].teamName") { value("Iniciados A") }
        }
    }

    @Test
    fun `an unfinished profile is a to-do`() {
        me.profileCompletedAt = null
        coachRepository.saveAndFlush(me)
        todos().andExpect { jsonPath("$[?(@.type=='PROFILE_INCOMPLETE')]") { isNotEmpty() } }
        me.profileCompletedAt = java.time.Instant.now()
        coachRepository.saveAndFlush(me)
        todos().andExpect { jsonPath("$[?(@.type=='PROFILE_INCOMPLETE')]") { isEmpty() } }
    }

    @Test
    fun `a team that plans is nudged while no block covers today`() {
        todos().andExpect { jsonPath("$[?(@.type=='PLAN_MISSING')].teamId") { value(team.id.toString()) } }
        val today = java.time.LocalDate.now()
        blockRepository.saveAndFlush(TrainingBlock(team.id!!, "Contenção", today, today.plusDays(7)))
        todos().andExpect { jsonPath("$[?(@.type=='PLAN_MISSING')]") { isEmpty() } }
    }

    @Test
    fun `a team is reminded to measure while someone consented has no recent height`() {
        todos().andExpect { jsonPath("$[?(@.type=='GROWTH_DUE')]") { isEmpty() } }
        submissionRepository.findByAthleteId(ana.id!!).forEach {
            it.consentPhysical = true
            submissionRepository.saveAndFlush(it)
        }
        todos().andExpect {
            jsonPath("$[?(@.type=='GROWTH_DUE')].teamId") { value(team.id.toString()) }
            jsonPath("$[?(@.type=='GROWTH_DUE')].detail") { value("1") }
        }
        measurementRepository.saveAndFlush(
            AthleteMeasurement(ana.id!!, MeasurementKind.HEIGHT, BigDecimal("158.4"), LocalDate.now(), MeasurementSource.COACH),
        )
        todos().andExpect { jsonPath("$[?(@.type=='GROWTH_DUE')]") { isEmpty() } }
    }

    @Test
    fun `other teams' work is not on this coach's list`() {
        at(-1, foreign, TeamEventType.TRAINING)
        todos().andExpect { jsonPath("$[?(@.type=='ATTENDANCE_MISSING')]") { isEmpty() } }
        mvc.get("/api/v1/coach/todos").andExpect { status { isUnauthorized() } }
    }

    @Test
    fun `a volleyball game of the last week with a call-up asks for its effort`() {
        val volleyball = activityRepository.save(activity("Infantis", sport = "Voleibol"))
        val rita = enrol("Rita", volleyball)
        val own = teamOf("Infantis", volleyball, me, rita)
        val game = at(-1, own, TeamEventType.GAME)
        gameRepository.saveAndFlush(GameDetails(game.id!!, HomeAway.HOME, "Rivais"))
        callUpRepository.saveAndFlush(CallUp(game.id!!).apply { players.add(CalledUpPlayer(rita.id!!)) })
        todos().andExpect { jsonPath("$[?(@.type=='EFFORT_MISSING')].eventId") { value(game.id.toString()) } }
        effortRepository.saveAndFlush(GameEffort(GameEffortId(game.id!!, rita.id!!), rpe = 5, minutes = 60))
        todos().andExpect { jsonPath("$[?(@.type=='EFFORT_MISSING')]") { isEmpty() } }
    }

    @Test
    fun `a team that asks for the medical exam counts the players still without a valid one`() {
        todos().andExpect {
            jsonPath("$[?(@.type=='EMD_DUE')].teamName") { value("Iniciados A") }
            jsonPath("$[?(@.type=='EMD_DUE')].detail") { value("1") }
        }
    }

    @Test
    fun `a futsal game asks for no effort to-do, since its stats page asks for it`() {
        val game = at(-1, team, TeamEventType.GAME)
        gameRepository.saveAndFlush(GameDetails(game.id!!, HomeAway.HOME, "Rivais"))
        callUpRepository.saveAndFlush(CallUp(game.id!!).apply { players.add(CalledUpPlayer(ana.id!!)) })
        todos().andExpect { jsonPath("$[?(@.type=='EFFORT_MISSING')]") { isEmpty() } }
    }

    private fun activity(level: String, sport: String = "Futsal") = Activity(
        sport = sport,
        level = level,
        season = SEASON,
        price = BigDecimal("30.00"),
        location = "Pavilhão",
        program = "Regular",
    )

    private fun teamOf(name: String, activity: Activity, staff: Coach, vararg athletes: Athlete): Team {
        val newTeam = Team(name = name, activity = activity)
        newTeam.coaches.add(staff)
        teamRepository.saveAndFlush(newTeam)
        athletes.forEach { newTeam.teamAthletes.add(TeamAthlete(TeamAthleteId(newTeam.id!!, it.id!!), newTeam, it)) }
        return teamRepository.saveAndFlush(newTeam)
    }

    private fun enrol(name: String, activity: Activity): Athlete {
        val parent = parentRepository.save(
            Parent(name = "$name Parent", email = "todo-${System.nanoTime()}@test.com", relation = ParentRelation.MAE, nif = "999999990", address = "Rua A"),
        )
        val athlete = athleteRepository.save(
            Athlete(name = name, birthDate = LocalDate.of(2013, 3, 1), gender = Gender.M, parent = parent),
        )
        val created = EnrollmentSubmission(athlete = athlete, parent = parent, season = SEASON, consentCancel = true, consentData = true)
        created.enrollments.add(Enrollment(submission = created, athlete = athlete, activity = activity, status = EnrollmentStatus.ACTIVE))
        submissionRepository.save(created)
        return athlete
    }

    private companion object {
        const val SEASON = "2026/2027"
    }
}
