package pt.adcca.controller

import java.math.BigDecimal
import java.time.Instant
import java.time.LocalDate
import java.time.temporal.ChronoUnit
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertFalse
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
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.GameDetails
import pt.adcca.model.GameEvent
import pt.adcca.model.Parent
import pt.adcca.model.Season
import pt.adcca.model.SessionAttendance
import pt.adcca.model.Team
import pt.adcca.model.TeamAthlete
import pt.adcca.model.TeamAthleteId
import pt.adcca.model.TeamEvent
import pt.adcca.model.UtPlan
import pt.adcca.model.UtPrevention
import pt.adcca.model.enums.AttendanceStatus
import pt.adcca.model.enums.GameEventType
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.HomeAway
import pt.adcca.model.enums.ParentRelation
import pt.adcca.model.enums.TeamEventType
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.AthleteInjuryRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.GameDetailsRepository
import pt.adcca.repository.GameEventRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.SessionAttendanceRepository
import pt.adcca.repository.TeamEventRepository
import pt.adcca.repository.TeamRepository
import pt.adcca.repository.UtPlanRepository

/** The aggregated club view, over HTTP, for the admin only. */
class ClubViewIT : IntegrationTestBase() {

    @Autowired private lateinit var context: WebApplicationContext
    @Autowired private lateinit var seasonRepository: SeasonRepository
    @Autowired private lateinit var activityRepository: ActivityRepository
    @Autowired private lateinit var parentRepository: ParentRepository
    @Autowired private lateinit var athleteRepository: AthleteRepository
    @Autowired private lateinit var submissionRepository: EnrollmentSubmissionRepository
    @Autowired private lateinit var teamRepository: TeamRepository
    @Autowired private lateinit var eventRepository: TeamEventRepository
    @Autowired private lateinit var attendanceRepository: SessionAttendanceRepository
    @Autowired private lateinit var detailsRepository: GameDetailsRepository
    @Autowired private lateinit var gameEventRepository: GameEventRepository
    @Autowired private lateinit var planRepository: UtPlanRepository
    @Autowired private lateinit var injuryRepository: AthleteInjuryRepository

    private lateinit var mvc: MockMvc
    private val adminJwt = jwt().authorities(SimpleGrantedAuthority("ROLE_ADMIN"))
    private val coachJwt = jwt().authorities(SimpleGrantedAuthority("ROLE_COACH"))
    private val past = Instant.now().minus(30, ChronoUnit.DAYS)

    @BeforeEach
    fun seed() {
        mvc = MockMvcBuilders.webAppContextSetup(context).apply<DefaultMockMvcBuilder>(springSecurity()).build()
        seasonRepository.findAll().forEach {
            it.isActive = false
            seasonRepository.save(it)
        }
        seasonRepository.saveAndFlush(
            seasonRepository.findByName(SEASON).orElseGet { Season(name = SEASON) }.apply { isActive = true },
        )
    }

    private fun bandPath(level: String, field: String) = "$.bands[?(@.level == '$level')].$field"

    private fun view() = mvc.get("/api/v1/admin/club-view") { with(adminJwt) }

    private fun squad(activity: Activity, count: Int, month: Int = 2): List<Athlete> =
        (1..count).map { enrol("Jogador $it ${activity.level}", activity, month) }

    /** A game where each player of [lineup] plays the whole of it. */
    private fun game(team: Team, lineup: List<Athlete>) {
        val event = eventRepository.save(
            TeamEvent(team.id!!, TeamEventType.GAME, startsAt = past, endsAt = past.plus(1, ChronoUnit.HOURS)),
        )
        detailsRepository.save(GameDetails(event.id!!, HomeAway.HOME, "Rivais"))
        lineup.forEachIndexed { seq, athlete ->
            gameEventRepository.save(
                GameEvent(
                    id = UUID.randomUUID(),
                    eventId = event.id!!,
                    half = 1,
                    second = 0,
                    seq = seq.toLong(),
                    team = "US",
                    type = GameEventType.STARTER,
                    athleteId = athlete.id,
                    recordedAt = past,
                ),
            )
        }
    }

    private fun training(team: Team, hours: Long = 2): TeamEvent = eventRepository.save(
        TeamEvent(team.id!!, TeamEventType.TRAINING, startsAt = past, endsAt = past.plus(hours, ChronoUnit.HOURS)),
    )

    @Test
    fun `minutes are shared by birth quarter, the 11+ is counted and the rate waits for enough hours`() {
        val activity = activityRepository.save(activity("Futsal", "Infantis"))
        val early = squad(activity, 3, month = 2)
        val late = squad(activity, 2, month = 11)
        val team = teamOf("Infantis A", activity, early + late)
        game(team, early)
        planRepository.save(UtPlan(eventId = training(team).id, prevention = UtPrevention(level = "2")))
        training(team)

        view().andExpect {
            status { isOk() }
            jsonPath("$.season") { value(SEASON) }
            jsonPath(bandPath("Infantis", "athletes")) { value(5) }
            jsonPath(bandPath("Infantis", "minutesShare[0]")) { value(100) }
            jsonPath(bandPath("Infantis", "minutesShare[3]")) { value(0) }
            jsonPath(bandPath("Infantis", "preventionPercent")) { value(50) }
            jsonPath(bandPath("Infantis", "injuriesPer1000h")) {
                value(org.hamcrest.Matchers.hasItem(org.hamcrest.Matchers.nullValue()))
            }
        }
    }

    @Test
    fun `with enough hours the injury rate appears`() {
        val activity = activityRepository.save(activity("Futsal", "Iniciados"))
        val players = squad(activity, 5)
        val team = teamOf("Iniciados A", activity, players)
        val long = training(team, hours = 300)
        players.forEach {
            attendanceRepository.save(SessionAttendance(eventId = long.id!!, athleteId = it.id, status = AttendanceStatus.PRESENT))
        }
        injuryRepository.save(AthleteInjury(players[0].id!!, LocalDate.of(2026, 10, 1)))

        view().andExpect { jsonPath(bandPath("Iniciados", "injuriesPer1000h")) { value(0.7) } }
    }

    @Test
    fun `a group too small to hide someone in shows no shares, and no one is named`() {
        val activity = activityRepository.save(activity("Futsal", "Juvenis"))
        val players = squad(activity, 3)
        game(teamOf("Juvenis A", activity, players), players)

        val body = view().andExpect {
            jsonPath(bandPath("Juvenis", "athletes")) { value(3) }
            jsonPath(bandPath("Juvenis", "minutesShare")) {
                value(org.hamcrest.Matchers.hasItem(org.hamcrest.Matchers.nullValue()))
            }
        }.andReturn().response.contentAsString
        assertFalse("Jogador" in body)
    }

    @Test
    fun `other sports stay out, and it is for the admin only`() {
        val volei = activityRepository.save(activity("Voleibol", "Sub-13"))
        teamOf("Voleibol", volei, squad(volei, 5))
        view().andExpect { jsonPath("$.bands[?(@.level == 'Sub-13')]") { isEmpty() } }
        mvc.get("/api/v1/admin/club-view") { with(coachJwt) }.andExpect { status { isForbidden() } }
    }

    private fun activity(sport: String, level: String) = Activity(
        sport = sport,
        level = level,
        season = SEASON,
        price = BigDecimal("30.00"),
        location = "Pavilhão",
        program = "Regular",
    )

    private fun teamOf(name: String, activity: Activity, athletes: List<Athlete>): Team {
        val newTeam = Team(name = name, activity = activity)
        teamRepository.saveAndFlush(newTeam)
        athletes.forEach { newTeam.teamAthletes.add(TeamAthlete(TeamAthleteId(newTeam.id!!, it.id!!), newTeam, it)) }
        return teamRepository.saveAndFlush(newTeam)
    }

    private fun enrol(name: String, activity: Activity, month: Int): Athlete {
        val parent = parentRepository.save(
            Parent(name = "$name Parent", email = "club-${System.nanoTime()}@test.com", relation = ParentRelation.MAE, nif = "999999990", address = "Rua A"),
        )
        val athlete = athleteRepository.save(
            Athlete(name = name, birthDate = LocalDate.of(2013, month, 1), gender = Gender.M, parent = parent),
        )
        val submission = EnrollmentSubmission(athlete = athlete, parent = parent, season = SEASON, consentCancel = true, consentData = true)
        submission.enrollments.add(Enrollment(submission = submission, athlete = athlete, activity = activity, status = EnrollmentStatus.ACTIVE))
        submissionRepository.save(submission)
        return athlete
    }

    private companion object {
        const val SEASON = "2026/2027"
    }
}
