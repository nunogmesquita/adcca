package pt.adcca.controller

import java.math.BigDecimal
import java.time.Duration
import java.time.Instant
import java.time.LocalDate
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
import pt.adcca.model.enums.PlayerPosition
import pt.adcca.model.enums.TeamEventType
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.SessionAttendanceRepository
import pt.adcca.repository.TeamEventRepository
import pt.adcca.repository.TeamRepository

/** `GET /athletes/{id}/teams`: an athlete on a Futsal team and a Ginástica team, plus an old season. */
class AthleteTeamsIT : IntegrationTestBase() {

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

    private lateinit var mvc: MockMvc
    private lateinit var athlete: Athlete
    private lateinit var futsalTeam: Team
    private lateinit var gymTeam: Team

    private val adminJwt = jwt().authorities(SimpleGrantedAuthority("ROLE_ADMIN"))
    private val coachJwt = jwt().authorities(SimpleGrantedAuthority("ROLE_COACH"))

    @BeforeEach
    fun seed() {
        mvc = MockMvcBuilders.webAppContextSetup(context).apply<DefaultMockMvcBuilder>(springSecurity()).build()
        seasonRepository.findAll().filter { it.isActive }.forEach { it.isActive = false; seasonRepository.saveAndFlush(it) }
        seasonRepository.findByName(SEASON).orElseGet { seasonRepository.saveAndFlush(Season(name = SEASON)) }
            .also { it.isActive = true; seasonRepository.saveAndFlush(it) }
        val coach = coachRepository.save(Coach(name = "Teams Coach").apply { cognitoSub = "athlete-teams-coach-sub" })

        val futsal = activityRepository.save(activity("Futsal", "INICIADOS", SEASON))
        val gym = activityRepository.save(activity("Ginástica", "BASE", SEASON))
        val old = activityRepository.save(activity("Futsal", "INICIADOS", "2025/2026"))
        athlete = athleteWith(futsal, gym)

        futsalTeam = teamOf("Iniciados A", futsal, athlete, coach, jersey = 7, position = PlayerPosition.PIVOT)
        gymTeam = teamOf("Ginástica Base", gym, athlete, null, jersey = null, position = null)
        teamOf("Iniciados 25/26", old, athlete, null, jersey = 3, position = PlayerPosition.GR)
    }

    @Test
    fun `an admin gets every team of the athlete in the active season with number and position`() {
        mvc.get("/api/v1/admin/athletes/${athlete.id}/teams") { with(adminJwt) }.andExpect {
            status { isOk() }
            jsonPath("$.length()") { value(2) }
            jsonPath("$[0].teamName") { value("Iniciados A") }
            jsonPath("$[0].sport") { value("Futsal") }
            jsonPath("$[0].level") { value("INICIADOS") }
            jsonPath("$[0].season") { value(SEASON) }
            jsonPath("$[0].jerseyNumber") { value(7) }
            jsonPath("$[0].position") { value("PIVOT") }
            jsonPath("$[1].teamName") { value("Ginástica Base") }
            jsonPath("$[1].jerseyNumber") { value(null) }
        }
    }

    @Test
    fun `each team says how many of its recorded trainings the athlete came to`() {
        listOf(AttendanceStatus.PRESENT, AttendanceStatus.LATE, AttendanceStatus.EXCUSED).forEachIndexed { day, status ->
            val start = Instant.parse("2026-10-13T17:00:00Z").plus(Duration.ofDays(day.toLong()))
            val event = eventRepository.saveAndFlush(
                TeamEvent(gymTeam.id!!, TeamEventType.TRAINING, null, start, start.plus(Duration.ofHours(1))),
            )
            attendanceRepository.saveAndFlush(
                SessionAttendance(eventId = event.id!!, athleteId = athlete.id, status = status),
            )
        }
        mvc.get("/api/v1/admin/athletes/${athlete.id}/teams") { with(adminJwt) }.andExpect {
            status { isOk() }
            jsonPath("$[0].sessions") { value(0) }
            jsonPath("$[1].sessions") { value(3) }
            jsonPath("$[1].attended") { value(2) }
        }
    }

    @Test
    fun `another season can be asked for`() {
        mvc.get("/api/v1/admin/athletes/${athlete.id}/teams?season=2025/2026") { with(adminJwt) }.andExpect {
            status { isOk() }
            jsonPath("$.length()") { value(1) }
            jsonPath("$[0].teamName") { value("Iniciados 25/26") }
        }
    }

    @Test
    fun `a coach only sees the athlete's teams they may open`() {
        mvc.get("/api/v1/admin/athletes/${athlete.id}/teams") { with(coachJwt) }.andExpect {
            status { isOk() }
            jsonPath("$.length()") { value(1) }
            jsonPath("$[0].teamId") { value(futsalTeam.id.toString()) }
        }
    }

    @Test
    fun `a coach is refused an athlete outside their teams`() {
        val stranger = athleteWith(activityRepository.save(activity("Futsal", "JUVENIS", SEASON)))

        mvc.get("/api/v1/admin/athletes/${stranger.id}/teams") { with(coachJwt) }
            .andExpect { status { isForbidden() } }
    }

    private fun activity(sport: String, level: String, season: String) = Activity(
        sport = sport, level = level, season = season, price = BigDecimal("30.00"),
        location = "Pavilhão", program = "Regular",
    )

    private fun athleteWith(vararg activities: Activity): Athlete {
        val parent = parentRepository.save(
            Parent(name = "P", email = "ateams-${System.nanoTime()}@test.com", relation = ParentRelation.MAE),
        )
        val a = athleteRepository.save(
            Athlete(name = "Atleta ${System.nanoTime()}", birthDate = LocalDate.of(2013, 3, 1), gender = Gender.M, parent = parent),
        )
        val submission = EnrollmentSubmission(
            athlete = a, parent = parent, season = SEASON, consentCancel = true, consentData = true,
        )
        activities.forEach {
            submission.enrollments.add(
                Enrollment(submission = submission, athlete = a, activity = it, status = EnrollmentStatus.ACTIVE),
            )
        }
        submissionRepository.save(submission)
        return a
    }

    private fun teamOf(
        name: String,
        activity: Activity,
        athlete: Athlete,
        staff: Coach?,
        jersey: Int?,
        position: PlayerPosition?,
    ): Team {
        val team = Team(name = name, activity = activity)
        staff?.let { team.coaches.add(it) }
        teamRepository.saveAndFlush(team)
        team.teamAthletes.add(
            TeamAthlete(TeamAthleteId(team.id!!, athlete.id!!), team, athlete, jerseyNumber = jersey, position = position),
        )
        return teamRepository.saveAndFlush(team)
    }

    private companion object {
        const val SEASON = "2026/2027"
    }
}
