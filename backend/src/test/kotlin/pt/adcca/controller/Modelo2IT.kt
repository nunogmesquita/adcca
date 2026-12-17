package pt.adcca.controller

import java.math.BigDecimal
import java.time.Instant
import java.time.LocalDate
import java.time.temporal.ChronoUnit
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.security.core.authority.SimpleGrantedAuthority
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt
import org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.request.RequestPostProcessor
import org.springframework.test.web.servlet.put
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
import pt.adcca.model.Team
import pt.adcca.model.TeamAthlete
import pt.adcca.model.TeamAthleteId
import pt.adcca.model.TeamEvent
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.model.enums.TeamEventType
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.TeamEventRepository
import pt.adcca.repository.TeamRepository

/** The Modelo 2 over HTTP: a season's form for Futsal players, a warning and never a block. */
class Modelo2IT : IntegrationTestBase() {

    @Autowired private lateinit var context: WebApplicationContext
    @Autowired private lateinit var seasonRepository: SeasonRepository
    @Autowired private lateinit var coachRepository: CoachRepository
    @Autowired private lateinit var activityRepository: ActivityRepository
    @Autowired private lateinit var parentRepository: ParentRepository
    @Autowired private lateinit var athleteRepository: AthleteRepository
    @Autowired private lateinit var submissionRepository: EnrollmentSubmissionRepository
    @Autowired private lateinit var teamRepository: TeamRepository
    @Autowired private lateinit var eventRepository: TeamEventRepository

    private lateinit var mvc: MockMvc
    private lateinit var team: Team
    private lateinit var ana: Athlete

    private val coachJwt = jwt().authorities(SimpleGrantedAuthority("ROLE_COACH"))
    private val adminJwt = jwt().authorities(SimpleGrantedAuthority("ROLE_ADMIN"))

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
        seasonRepository.saveAndFlush(
            seasonRepository.findByName(SEASON).orElseGet { Season(name = SEASON) }.apply { isActive = true },
        )
        val me = coachRepository.save(Coach(name = "M2 Me").apply { cognitoSub = "modelo2-sub" })
        val activity = activityRepository.save(activity("Futsal", "Iniciados"))
        ana = enrol("Ana", activity)
        team = teamOf("Iniciados A", activity, me, ana)
    }

    private fun url(athlete: Athlete = ana) = "/api/v1/coach/athletes/${athlete.id}/modelo2"

    private fun save(status: String, jwt: RequestPostProcessor = coachJwt) = mvc.put(url()) {
        with(jwt)
        contentType = MediaType.APPLICATION_JSON
        content = """{"status":"$status"}"""
    }

    @Test
    fun `a Futsal player's is pending until handed in, on the squad and the call-up`() {
        val squad = "/api/v1/admin/coaches/my-teams/${team.id}/squad"
        mvc.get(squad) { with(coachJwt) }.andExpect { jsonPath("$[0].modelo2") { value("PENDING") } }
        mvc.get(url()) { with(coachJwt) }.andExpect {
            jsonPath("$.applies") { value(true) }
            jsonPath("$.status") { value("PENDING") }
        }
        save("DELIVERED").andExpect { jsonPath("$.status") { value("DELIVERED") } }
        mvc.get(squad) { with(coachJwt) }.andExpect { jsonPath("$[0].modelo2") { value("DELIVERED") } }

        val game = eventRepository.save(
            TeamEvent(
                team.id!!,
                TeamEventType.GAME,
                startsAt = Instant.now().plus(2, ChronoUnit.DAYS),
                endsAt = Instant.now().plus(2, ChronoUnit.DAYS).plus(1, ChronoUnit.HOURS),
            ),
        )
        mvc.get("/api/v1/admin/coaches/my-teams/${team.id}/calendar/events/${game.id}/call-up") { with(coachJwt) }
            .andExpect { jsonPath("$.players[0].modelo2") { value("DELIVERED") } }
    }

    @Test
    fun `the admin records it too, and it needs a state`() {
        save("DELIVERED", adminJwt).andExpect { jsonPath("$.status") { value("DELIVERED") } }
        mvc.put(url()) {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = "{}"
        }.andExpect { status { isBadRequest() } }
    }

    @Test
    fun `volleyball players hand in none`() {
        val volei = activityRepository.save(activity("Voleibol", "Infantis"))
        val rita = enrol("Rita", volei)
        val own = teamOf("Voleibol", volei, team.coaches.first(), rita)
        mvc.get("/api/v1/admin/coaches/my-teams/${own.id}/squad") { with(coachJwt) }.andExpect {
            jsonPath("$[0].modelo2") { value(org.hamcrest.Matchers.nullValue()) }
        }
        mvc.get(url(rita)) { with(coachJwt) }.andExpect { jsonPath("$.applies") { value(false) } }
    }

    private fun activity(sport: String, level: String) = Activity(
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
            Parent(name = "$name Parent", email = "emd-${System.nanoTime()}@test.com", relation = ParentRelation.MAE, nif = "999999990"),
        )
        val athlete = athleteRepository.save(
            Athlete(name = name, birthDate = LocalDate.of(2013, 3, 1), gender = Gender.M, parent = parent),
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
