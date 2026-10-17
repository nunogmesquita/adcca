package pt.adcca.controller

import java.math.BigDecimal
import java.time.Instant
import java.time.LocalDate
import java.time.temporal.ChronoUnit
import org.junit.jupiter.api.BeforeEach
import org.mockito.kotlin.any
import org.mockito.kotlin.whenever
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.test.context.bean.override.mockito.MockitoBean
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.security.core.authority.SimpleGrantedAuthority
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt
import org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.ResultActionsDsl
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.setup.DefaultMockMvcBuilder
import org.springframework.test.web.servlet.setup.MockMvcBuilders
import org.springframework.web.context.WebApplicationContext
import pt.adcca.IntegrationTestBase
import pt.adcca.error.ForbiddenException
import pt.adcca.service.CoachAuthService
import pt.adcca.model.Activity
import pt.adcca.model.Assessment
import pt.adcca.model.AssessmentValue
import pt.adcca.model.AssessmentValueId
import pt.adcca.model.Athlete
import pt.adcca.model.AthleteInjury
import pt.adcca.model.Coach
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.GameEffort
import pt.adcca.model.GameEffortId
import pt.adcca.model.Parent
import pt.adcca.model.Season
import pt.adcca.model.SessionAttendance
import pt.adcca.model.Team
import pt.adcca.model.TeamAthlete
import pt.adcca.model.TeamAthleteId
import pt.adcca.model.TeamEvent
import pt.adcca.model.enums.AttendanceStatus
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.model.enums.TeamEventType
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.AssessmentRepository
import pt.adcca.repository.AssessmentValueRepository
import pt.adcca.repository.AthleteInjuryRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.GameEffortRepository
import pt.adcca.repository.MetricDefinitionRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.SessionAttendanceRepository
import pt.adcca.repository.TeamEventRepository
import pt.adcca.repository.TeamRepository

/** An athlete's physical report: locked without consent, joined across teams, limited by who is looking. */
class PhysicalReportIT : IntegrationTestBase() {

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
    @Autowired private lateinit var effortRepository: GameEffortRepository
    @Autowired private lateinit var assessmentRepository: AssessmentRepository
    @Autowired private lateinit var valueRepository: AssessmentValueRepository
    @Autowired private lateinit var metricRepository: MetricDefinitionRepository
    @Autowired private lateinit var injuryRepository: AthleteInjuryRepository

    // With Cognito off in tests there is only ever one coach, so the caller is chosen by the token's subject.
    @MockitoBean private lateinit var coachAuthService: CoachAuthService

    private lateinit var mvc: MockMvc
    private lateinit var current: Team
    private lateinit var past: Team
    private lateinit var ana: Athlete
    private lateinit var submission: EnrollmentSubmission

    private val currentCoachJwt = jwt().authorities(SimpleGrantedAuthority("ROLE_COACH")).jwt { it.subject("report-current") }
    private val pastCoachJwt = jwt().authorities(SimpleGrantedAuthority("ROLE_COACH")).jwt { it.subject("report-past") }
    private val strangerJwt = jwt().authorities(SimpleGrantedAuthority("ROLE_COACH")).jwt { it.subject("report-stranger") }
    private val adminJwt = jwt().authorities(SimpleGrantedAuthority("ROLE_ADMIN"))

    private val today = LocalDate.now(java.time.ZoneId.of("Europe/Lisbon"))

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
        seasonRepository.saveAndFlush(seasonRepository.findByName(CURRENT).orElseGet { Season(name = CURRENT) }.apply { isActive = true })
        seasonRepository.findByName(PAST).orElseGet { seasonRepository.saveAndFlush(Season(name = PAST)) }

        val currentCoach = coachRepository.save(Coach(name = "Current").apply { cognitoSub = "report-current" })
        val pastCoach = coachRepository.save(Coach(name = "Past").apply { cognitoSub = "report-past" })
        val strangerCoach = coachRepository.save(Coach(name = "Stranger").apply { cognitoSub = "report-stranger" })
        val bySubject = listOf(currentCoach, pastCoach, strangerCoach).associateBy { it.cognitoSub }
        whenever(coachAuthService.resolveCoach(any())).thenAnswer {
            bySubject[(it.arguments[0] as Jwt?)?.subject] ?: throw ForbiddenException("Nenhum treinador", CoachAuthService.NOT_A_COACH)
        }

        val currentActivity = activityRepository.save(activity("INICIADOS", CURRENT))
        val pastActivity = activityRepository.save(activity("INFANTIS", PAST))
        ana = enrol("Ana", currentActivity)
        current = teamOf("Iniciados A", currentActivity, currentCoach, ana)
        past = teamOf("Infantis A", pastActivity, pastCoach, ana)
    }

    private fun get(jwt: org.springframework.test.web.servlet.request.RequestPostProcessor): ResultActionsDsl =
        mvc.get("/api/v1/coach/athletes/${ana.id}/physical-report") { with(jwt) }

    private fun consent(granted: Boolean) {
        submission.consentPhysical = granted
        submissionRepository.saveAndFlush(submission)
    }

    private fun at(daysAgo: Long, team: Team, type: TeamEventType = TeamEventType.TRAINING): TeamEvent {
        val start = today.minusDays(daysAgo).atTime(18, 0).atZone(java.time.ZoneId.of("Europe/Lisbon")).toInstant()
        return eventRepository.saveAndFlush(TeamEvent(team.id!!, type, null, start, start.plus(90, ChronoUnit.MINUTES)))
    }

    private fun attended(event: TeamEvent, status: AttendanceStatus, rpe: Int? = null, guest: Boolean = false, wellness: Int? = null) =
        attendanceRepository.saveAndFlush(
            SessionAttendance(
                eventId = event.id!!,
                athleteId = ana.id,
                status = status,
                rpe = rpe,
                guest = guest,
                sleep = wellness,
                fatigue = wellness,
                stress = wellness,
                soreness = wellness,
            ),
        )

    @Test
    fun `without the guardian's declaration the report is locked and empty`() {
        attended(at(1, current), AttendanceStatus.PRESENT, rpe = 5)
        consent(false)
        get(currentCoachJwt).andExpect {
            status { isOk() }
            jsonPath("$.consent") { value(false) }
            jsonPath("$.load") { doesNotExist() }
            jsonPath("$.sessions.length()") { value(0) }
        }
    }

    @Test
    fun `with consent the load, its indicators and attendance are worked out`() {
        consent(true)
        attended(at(1, current), AttendanceStatus.PRESENT, rpe = 5, wellness = 3)
        attended(at(8, current), AttendanceStatus.LATE, rpe = 7)
        attended(at(15, current), AttendanceStatus.ABSENT)
        // A game two days ago: effort 8 over 30 minutes.
        val game = at(2, current, TeamEventType.GAME)
        effortRepository.saveAndFlush(GameEffort(GameEffortId(game.id!!, ana.id!!), 8, 30, null, Instant.now()))

        get(currentCoachJwt).andExpect {
            status { isOk() }
            jsonPath("$.consent") { value(true) }
            // 2 of 3 trainings attended.
            jsonPath("$.attendance.sessions") { value(3) }
            jsonPath("$.attendance.attended") { value(2) }
            jsonPath("$.attendance.percent") { value(67) }
            // Acute: 5x90 + 8x30 = 690; chronic: (690 + 7x90) / 4 = 330; ratio 2.09 is high.
            jsonPath("$.load.acute") { value(690) }
            jsonPath("$.load.chronicWeekly") { value(330.0) }
            jsonPath("$.load.flag") { value("HIGH") }
            jsonPath("$.load.weeks.length()") { value(8) }
            jsonPath("$.sessions.length()") { value(3) }
            jsonPath("$.sessions[?(@.kind=='TRAINING' && @.hooper==12)].load") { value(450) }
        }
    }

    @Test
    fun `a game without minutes counts for nothing yet, and a guest session counts for load but not attendance`() {
        consent(true)
        val game = at(1, current, TeamEventType.GAME)
        effortRepository.saveAndFlush(GameEffort(GameEffortId(game.id!!, ana.id!!), 8, null, null, Instant.now()))
        attended(at(2, current), AttendanceStatus.PRESENT, rpe = 4, guest = true)

        get(currentCoachJwt).andExpect {
            jsonPath("$.attendance.sessions") { value(0) }
            jsonPath("$.attendance.percent") { value(null) }
            jsonPath("$.load.acute") { value(360) }
        }
    }

    @Test
    fun `test results are listed per metric, oldest first`() {
        consent(true)
        val cmj = metricRepository.findAllByOrderByBuiltinDescNameAsc().first { it.code == "CMJ" }
        listOf(today.minusDays(30) to "28.50", today.minusDays(2) to "31.00").forEach { (date, value) ->
            val assessment = assessmentRepository.saveAndFlush(Assessment(current.id!!, date))
            valueRepository.saveAndFlush(
                AssessmentValue(AssessmentValueId(assessment.id!!, ana.id!!, cmj.id!!), BigDecimal(value)),
            )
        }
        get(currentCoachJwt).andExpect {
            jsonPath("$.metrics.length()") { value(1) }
            jsonPath("$.metrics[0].name") { value("Salto vertical (CMJ)") }
            jsonPath("$.metrics[0].higherIsBetter") { value(true) }
            jsonPath("$.metrics[0].points[0].value") { value(28.5) }
            jsonPath("$.metrics[0].points[1].value") { value(31.0) }
        }
    }

    @Test
    fun `the coach of the current squad sees every season and the injuries`() {
        consent(true)
        attended(at(1, current), AttendanceStatus.PRESENT, rpe = 5)
        attended(at(400, past), AttendanceStatus.PRESENT, rpe = 6)
        injuryRepository.saveAndFlush(AthleteInjury(athleteId = ana.id!!, startedOn = today.minusDays(3), description = "Entorse"))

        get(currentCoachJwt).andExpect {
            jsonPath("$.allSeasons") { value(true) }
            jsonPath("$.sessions.length()") { value(2) }
            jsonPath("$.injuries.length()") { value(1) }
        }
    }

    @Test
    fun `the coach of a past season sees only that season, and no injuries`() {
        consent(true)
        attended(at(1, current), AttendanceStatus.PRESENT, rpe = 5)
        attended(at(400, past), AttendanceStatus.PRESENT, rpe = 6)
        injuryRepository.saveAndFlush(AthleteInjury(athleteId = ana.id!!, startedOn = today.minusDays(3)))

        get(pastCoachJwt).andExpect {
            jsonPath("$.allSeasons") { value(false) }
            jsonPath("$.sessions.length()") { value(1) }
            jsonPath("$.sessions[0].load") { value(540) }
            jsonPath("$.injuries.length()") { value(0) }
        }
    }

    @Test
    fun `an unrelated coach is refused and the admin reads everything`() {
        consent(true)
        attended(at(1, current), AttendanceStatus.PRESENT, rpe = 5)
        get(strangerJwt).andExpect { status { isForbidden() } }
        get(adminJwt).andExpect {
            status { isOk() }
            jsonPath("$.allSeasons") { value(true) }
            jsonPath("$.sessions.length()") { value(1) }
        }
        mvc.get("/api/v1/coach/athletes/${ana.id}/physical-report").andExpect { status { isUnauthorized() } }
    }

    private fun activity(level: String, season: String) = Activity(
        sport = "Futsal",
        level = level,
        season = season,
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
            Parent(name = "$name Parent", email = "rep-${System.nanoTime()}@test.com", relation = ParentRelation.MAE, nif = "999999990", address = "Rua A"),
        )
        val athlete = athleteRepository.save(
            Athlete(name = name, birthDate = LocalDate.of(2013, 3, 1), gender = Gender.M, parent = parent),
        )
        val created = EnrollmentSubmission(athlete = athlete, parent = parent, season = CURRENT, consentCancel = true, consentData = true)
        created.enrollments.add(Enrollment(submission = created, athlete = athlete, activity = activity, status = EnrollmentStatus.ACTIVE))
        submission = submissionRepository.save(created)
        return athlete
    }

    private companion object {
        const val CURRENT = "2026/2027"
        const val PAST = "2025/2026"
    }
}
