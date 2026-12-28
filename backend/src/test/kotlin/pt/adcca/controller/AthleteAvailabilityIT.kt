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
import org.springframework.http.MediaType
import org.springframework.security.core.authority.SimpleGrantedAuthority
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt
import org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.ResultActionsDsl
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.put
import org.springframework.test.web.servlet.setup.DefaultMockMvcBuilder
import org.springframework.test.web.servlet.setup.MockMvcBuilders
import org.springframework.web.context.WebApplicationContext
import pt.adcca.IntegrationTestBase
import pt.adcca.error.ForbiddenException
import pt.adcca.service.CoachAuthService
import pt.adcca.model.Activity
import pt.adcca.model.Athlete
import pt.adcca.model.AthleteInjury
import pt.adcca.model.Coach
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.EnrollmentSubmission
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
import pt.adcca.repository.AthleteInjuryRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.SessionAttendanceRepository
import pt.adcca.repository.TeamEventRepository
import pt.adcca.repository.TeamRepository

/** Whether an athlete is injured and how much they train, limited by who is looking. */
class AthleteAvailabilityIT : IntegrationTestBase() {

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
        mvc.get("/api/v1/coach/athletes/${ana.id}/availability") { with(jwt) }

    private fun at(daysAgo: Long, team: Team, type: TeamEventType = TeamEventType.TRAINING): TeamEvent {
        val start = today.minusDays(daysAgo).atTime(18, 0).atZone(java.time.ZoneId.of("Europe/Lisbon")).toInstant()
        return eventRepository.saveAndFlush(TeamEvent(team.id!!, type, null, start, start.plus(90, ChronoUnit.MINUTES)))
    }

    private fun attended(event: TeamEvent, status: AttendanceStatus, guest: Boolean = false) =
        attendanceRepository.saveAndFlush(
            SessionAttendance(eventId = event.id!!, athleteId = ana.id, status = status, guest = guest),
        )

    private fun injure(startedOn: LocalDate = today.minusDays(3), note: String? = null) =
        injuryRepository.saveAndFlush(AthleteInjury(athleteId = ana.id!!, startedOn = startedOn, description = note))

    @Test
    fun `the attendance counts this season's trainings, without those as a guest`() {
        attended(at(1, current), AttendanceStatus.PRESENT)
        attended(at(8, current), AttendanceStatus.LATE)
        attended(at(15, current), AttendanceStatus.ABSENT)
        attended(at(2, current), AttendanceStatus.PRESENT, guest = true)
        attended(at(400, past), AttendanceStatus.ABSENT)

        get(currentCoachJwt).andExpect {
            status { isOk() }
            jsonPath("$.attendance.sessions") { value(3) }
            jsonPath("$.attendance.attended") { value(2) }
            jsonPath("$.attendance.percent") { value(67) }
        }
    }

    @Test
    fun `with no trainings recorded there is no percentage`() {
        get(currentCoachJwt).andExpect {
            jsonPath("$.attendance.sessions") { value(0) }
            jsonPath("$.attendance.percent") { value(null) }
            jsonPath("$.injury") { value(null) }
        }
    }

    @Test
    fun `a coach of the same sport reads everything but adds nothing`() {
        injure(note = "Entorse")
        // The past season's coach reads the current squad's team too, as every futsal coach does.
        get(pastCoachJwt).andExpect {
            jsonPath("$.allSeasons") { value(true) }
            jsonPath("$.canEdit") { value(false) }
            jsonPath("$.injury.note") { value("Entorse") }
            jsonPath("$.injury.startedOn") { value(today.minusDays(3).toString()) }
        }
        get(currentCoachJwt).andExpect { jsonPath("$.canEdit") { value(true) } }
    }

    @Test
    fun `an unrelated coach is refused, and the admin reads and writes nothing`() {
        injure()
        get(strangerJwt).andExpect { status { isForbidden() } }
        get(adminJwt).andExpect {
            status { isOk() }
            jsonPath("$.injury.startedOn") { exists() }
        }
        listOf(adminJwt, strangerJwt, pastCoachJwt).forEach { jwt ->
            mvc.put("/api/v1/coach/athletes/${ana.id}/availability") {
                with(jwt)
                contentType = MediaType.APPLICATION_JSON
                content = """{"injured":false}"""
            }.andExpect { status { isForbidden() } }
        }
        mvc.get("/api/v1/coach/athletes/${ana.id}/availability").andExpect { status { isUnauthorized() } }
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
            Parent(name = "$name Parent", email = "rep-${System.nanoTime()}@test.com", relation = ParentRelation.MAE, nif = "999999990"),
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
