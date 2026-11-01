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
import org.springframework.test.web.servlet.ResultActionsDsl
import org.springframework.test.web.servlet.get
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
import pt.adcca.service.ReferencialService

/** Trained minutes and ratings over HTTP, as a coach of the team. */
class AnalysisIT : IntegrationTestBase() {

    @Autowired private lateinit var context: WebApplicationContext
    @Autowired private lateinit var seasonRepository: SeasonRepository
    @Autowired private lateinit var coachRepository: CoachRepository
    @Autowired private lateinit var activityRepository: ActivityRepository
    @Autowired private lateinit var teamRepository: TeamRepository
    @Autowired private lateinit var eventRepository: TeamEventRepository
    @Autowired private lateinit var parentRepository: ParentRepository
    @Autowired private lateinit var athleteRepository: AthleteRepository
    @Autowired private lateinit var submissionRepository: EnrollmentSubmissionRepository
    @Autowired private lateinit var referencial: ReferencialService

    private lateinit var mvc: MockMvc
    private lateinit var team: Team
    private lateinit var young: Team
    private lateinit var ana: Athlete
    private lateinit var principle: String

    private val coachJwt = jwt().jwt { it.subject("analysis-sub") }
        .authorities(SimpleGrantedAuthority("ROLE_COACH"))

    @BeforeEach
    fun seed() {
        mvc = MockMvcBuilders.webAppContextSetup(context).apply<DefaultMockMvcBuilder>(springSecurity()).build()
        seasonRepository.saveAndFlush(Season(name = SEASON).apply { isActive = true })
        val me = coachRepository.save(Coach(name = "Analysis Me").apply { cognitoSub = "analysis-sub" })
        val activity = activityRepository.save(activity("INICIADOS"))
        ana = enrol("Ana", activity)
        team = teamOf("Iniciados A", activity, me, ana)
        young = teamOf("Benjamins A", activityRepository.save(activity("BENJAMINS")), me)
        principle = referencial.referencial().principles.first().code
    }

    @Test
    fun `counts the minutes of what was done in sessions already held`() {
        val past = training(Instant.now().minus(2, ChronoUnit.DAYS))
        val future = training(Instant.now().plus(2, ChronoUnit.DAYS))
        val tagged = """"details":{"moment":"ORGANIZACAO_DEFENSIVA","principles":["$principle"],
            "fundamentos":[],"actions":[]}"""
        plan(
            past,
            """{"exercises":[
                {"content":{"name":"A","part":"MAIN","durationMinutes":10,"repetitions":3,$tagged}},
                {"notDone":true,"content":{"name":"B","part":"MAIN","durationMinutes":50,$tagged}},
                {"content":{"name":"C","part":"FINAL","durationMinutes":5}}]}""",
        )
        plan(future, """{"exercises":[{"content":{"name":"D","part":"MAIN","durationMinutes":40,$tagged}}]}""")
        mvc.get("${base()}/trained") { with(coachJwt) }.andExpect {
            status { isOk() }
            jsonPath("$.sessions") { value(1) }
            jsonPath("$.exercises") { value(2) }
            jsonPath("$.classified") { value(1) }
            jsonPath("$.moments.ORGANIZACAO_DEFENSIVA") { value(30) }
            jsonPath("$.principles.$principle") { value(30) }
        }
        val after = LocalDate.now().plusDays(1)
        mvc.get("${base()}/trained?from=$after") { with(coachJwt) }.andExpect {
            jsonPath("$.sessions") { value(0) }
        }
    }

    @Test
    fun `keeps, changes and clears a player's rating`() {
        val body = { value: String ->
            """{"athleteId":"${ana.id}","round":1,"principle":"$principle","rating":$value}"""
        }
        send("${base()}/player-ratings", body("\"PARCIAL\"")).andExpect { status { isNoContent() } }
        send("${base()}/player-ratings", body("\"SIM\"")).andExpect { status { isNoContent() } }
        mvc.get("${base()}/player-ratings") { with(coachJwt) }.andExpect {
            jsonPath("$.length()") { value(1) }
            jsonPath("$[0].rating") { value("SIM") }
        }
        send("${base()}/player-ratings", body("null")).andExpect { status { isNoContent() } }
        mvc.get("${base()}/player-ratings") { with(coachJwt) }.andExpect { jsonPath("$.length()") { value(0) } }
    }

    @Test
    fun `refuses ratings for the wrong round, princípio or age`() {
        val line = """"athleteId":"${ana.id}","rating":"SIM""""
        send("${base()}/player-ratings", """{"round":4,"principle":"$principle",$line}""")
            .andExpect { status { isBadRequest() } }
        send("${base()}/player-ratings", """{"round":1,"principle":"NOPE",$line}""")
            .andExpect { status { isBadRequest() } }
        send("${base(young)}/player-ratings", """{"round":1,"principle":"$principle",$line}""")
            .andExpect { status { isBadRequest() } }
    }

    @Test
    fun `rates the team at the end of a half`() {
        val game = eventRepository.saveAndFlush(
            TeamEvent(
                team.id!!,
                TeamEventType.GAME,
                startsAt = Instant.parse("2026-11-07T11:00:00Z"),
                endsAt = Instant.parse("2026-11-07T12:00:00Z"),
            ),
        )
        val url = "${base()}/games/${game.id}/half-ratings/1"
        send(url, """{"ratings":{"PASSING":"PARCIAL","$principle":"SIM"}}""").andExpect { status { isOk() } }
        mvc.get("${base()}/half-ratings") { with(coachJwt) }.andExpect {
            jsonPath("$[0].ratings.PASSING") { value("PARCIAL") }
        }
        send(url, """{"ratings":{"NOPE":"SIM"}}""").andExpect { status { isBadRequest() } }
    }

    private fun send(url: String, body: String): ResultActionsDsl = mvc.put(url) {
        with(coachJwt)
        contentType = MediaType.APPLICATION_JSON
        content = body
    }

    private fun plan(event: TeamEvent, body: String) =
        send("/api/v1/admin/coaches/my-teams/${team.id}/calendar/events/${event.id}/plan", body)
            .andExpect { status { isOk() } }

    private fun training(start: Instant) = eventRepository.saveAndFlush(
        TeamEvent(team.id!!, TeamEventType.TRAINING, startsAt = start, endsAt = start.plusSeconds(HOUR)),
    )

    private fun base(of: Team = team) = "/api/v1/admin/coaches/my-teams/${of.id}/analysis"

    private fun activity(level: String) = Activity(
        sport = "Futsal",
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
            Parent(
                name = "$name Parent",
                email = "analysis-${System.nanoTime()}@test.com",
                relation = ParentRelation.MAE,
                nif = "999999990",
                address = "Rua A",
            ),
        )
        val athlete = athleteRepository.save(
            Athlete(name = name, birthDate = LocalDate.of(2013, 3, 1), gender = Gender.M, parent = parent),
        )
        val submission = EnrollmentSubmission(
            athlete = athlete,
            parent = parent,
            season = SEASON,
            consentCancel = true,
            consentData = true,
        )
        submission.enrollments.add(
            Enrollment(
                submission = submission,
                athlete = athlete,
                activity = activity,
                status = EnrollmentStatus.ACTIVE,
            ),
        )
        submissionRepository.save(submission)
        return athlete
    }

    private companion object {
        const val SEASON = "2026/2027"
        const val HOUR = 3600L
    }
}
