package pt.adcca.controller

import java.math.BigDecimal
import java.time.LocalDate
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.security.core.authority.SimpleGrantedAuthority
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt
import org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.ResultActionsDsl
import org.springframework.test.web.servlet.delete
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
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
import pt.adcca.repository.TeamSeasonRepository
import java.time.Instant
import java.util.UUID

/** Effort after a game, video links and the season's logs, over HTTP. */
class GameExtrasIT : IntegrationTestBase() {

    @Autowired private lateinit var context: WebApplicationContext
    @Autowired private lateinit var seasonRepository: SeasonRepository
    @Autowired private lateinit var coachRepository: CoachRepository
    @Autowired private lateinit var activityRepository: ActivityRepository
    @Autowired private lateinit var parentRepository: ParentRepository
    @Autowired private lateinit var athleteRepository: AthleteRepository
    @Autowired private lateinit var submissionRepository: EnrollmentSubmissionRepository
    @Autowired private lateinit var teamRepository: TeamRepository
    @Autowired private lateinit var eventRepository: TeamEventRepository
    @Autowired private lateinit var teamSeasonRepository: TeamSeasonRepository
    @Autowired private lateinit var gameDetailsRepository: pt.adcca.repository.GameDetailsRepository
    @Autowired private lateinit var injuryRepository: pt.adcca.repository.AthleteInjuryRepository

    private lateinit var mvc: MockMvc
    private lateinit var team: Team
    private lateinit var foreign: Team
    private lateinit var ana: Athlete
    private lateinit var rui: Athlete
    private lateinit var visitor: Athlete
    private lateinit var game: TeamEvent
    private lateinit var training: TeamEvent

    private val coachJwt = jwt().authorities(SimpleGrantedAuthority("ROLE_COACH"))

    @BeforeEach
    fun seed() {
        mvc = MockMvcBuilders.webAppContextSetup(context).apply<DefaultMockMvcBuilder>(springSecurity()).build()
        seasonRepository.saveAndFlush(Season(name = SEASON).apply { isActive = true })
        val me = coachRepository.save(Coach(name = "Extras Me").apply { cognitoSub = "game-extras-sub" })
        val activity = activityRepository.save(activity("INICIADOS"))
        ana = enrol("Ana", activity)
        rui = enrol("Rui", activity)
        visitor = enrol("Visitante", activityRepository.save(activity("INFANTIS")))
        team = teamOf("Iniciados A", activity, me, ana, rui)
        foreign = teamOf("Juvenis", activityRepository.save(activity("JUVENIS")), coachRepository.save(Coach(name = "Extras Other")))
        training = event(team, TeamEventType.TRAINING, "2026-10-13T17:00:00Z", "2026-10-13T18:30:00Z")
        game = event(team, TeamEventType.GAME, "2026-10-17T09:00:00Z", "2026-10-17T10:30:00Z")
    }

    @Test
    fun `a game's effort is saved for called-up players and read back`() {
        callUp(ana, rui)
        putEffort("""{"efforts":[{"athleteId":"${ana.id}","rpe":7},{"athleteId":"${rui.id}","rpe":3}]}""").andExpect {
            status { isOk() }
            jsonPath("$.efforts.length()") { value(2) }
        }
        mvc.get("${base(game)}/effort") { with(coachJwt) }.andExpect {
            jsonPath("$.efforts[?(@.athleteId=='${ana.id}')].rpe") { value(7) }
        }
        // Saving again replaces what was there.
        putEffort("""{"efforts":[{"athleteId":"${ana.id}","rpe":9}]}""").andExpect { status { isOk() } }
        mvc.get("${base(game)}/effort") { with(coachJwt) }.andExpect {
            jsonPath("$.efforts.length()") { value(1) }
            jsonPath("$.efforts[0].rpe") { value(9) }
        }
    }

    @Test
    fun `effort must be 0 to 10, from a called-up player, on a game`() {
        callUp(ana)
        putEffort("""{"efforts":[{"athleteId":"${ana.id}","rpe":11}]}""").andExpect { status { isBadRequest() } }
        putEffort("""{"efforts":[{"athleteId":"${ana.id}","rpe":-1}]}""").andExpect { status { isBadRequest() } }
        putEffort("""{"efforts":[{"athleteId":"${rui.id}","rpe":5}]}""").andExpect { status { isBadRequest() } }
        putEffort("""{"efforts":[{"rpe":5}]}""").andExpect { status { isBadRequest() } }
        mvc.get("${base(training)}/effort") { with(coachJwt) }.andExpect { status { isBadRequest() } }
    }

    @Test
    fun `a game takes video links with the second the match kicks off`() {
        val id = addMedia("""{"url":"https://drive.google.com/file/d/abc/view","label":"Jogo completo","kickoffOffsetSeconds":95}""")
            .andExpect {
                status { isCreated() }
                jsonPath("$.kickoffOffsetSeconds") { value(95) }
            }.andReturn().response.contentAsString.let { Regex("\"id\":\"([^\"]+)\"").find(it)!!.groupValues[1] }

        mvc.get("${base(game)}/media") { with(coachJwt) }.andExpect {
            jsonPath("$.length()") { value(1) }
            jsonPath("$[0].label") { value("Jogo completo") }
        }
        mvc.put("${base(game)}/media/$id") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"url":"https://drive.google.com/file/d/xyz/view","label":"Parte 2","kickoffOffsetSeconds":10}"""
        }.andExpect {
            status { isOk() }
            jsonPath("$.label") { value("Parte 2") }
        }
        mvc.delete("${base(game)}/media/$id") { with(coachJwt) }.andExpect { status { isNoContent() } }
        mvc.get("${base(game)}/media") { with(coachJwt) }.andExpect { jsonPath("$.length()") { value(0) } }
    }

    @Test
    fun `only https links are accepted, and a training has no kickoff offset`() {
        addMedia("""{"url":"http://example.com/v"}""").andExpect { status { isBadRequest() } }
        addMedia("""{"url":"not a link"}""").andExpect { status { isBadRequest() } }
        addMedia("""{"url":"https://drive.google.com/x","kickoffOffsetSeconds":-5}""").andExpect { status { isBadRequest() } }
        mvc.post("${base(training)}/media") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"url":"https://drive.google.com/x","label":"UT","kickoffOffsetSeconds":30}"""
        }.andExpect {
            status { isCreated() }
            jsonPath("$.kickoffOffsetSeconds") { doesNotExist() }
        }
    }

    @Test
    fun `another coach's game of the same sport is read, never changed`() {
        mvc.get("/api/v1/admin/coaches/my-teams/${foreign.id}/calendar/events/${game.id}/media") { with(coachJwt) }
            .andExpect { status { isNotFound() } }
        mvc.get("/api/v1/admin/coaches/my-teams/${foreign.id}/games/logs") { with(coachJwt) }.andExpect { status { isOk() } }
        val theirs = event(foreign, TeamEventType.GAME, "2026-10-21T09:00:00Z", "2026-10-21T10:30:00Z")
        mvc.post("/api/v1/admin/coaches/my-teams/${foreign.id}/calendar/events/${theirs.id}/media") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"url":"https://example.com/v"}"""
        }.andExpect { status { isForbidden() } }
        mvc.get("/api/v1/admin/coaches/my-teams/${team.id}/calendar/events/${event(foreign, TeamEventType.GAME, "2026-10-20T09:00:00Z", "2026-10-20T10:30:00Z").id}/media") {
            with(coachJwt)
        }.andExpect { status { isNotFound() } }
    }

    @Test
    fun `the season's logs hold each game that was recorded, oldest first`() {
        val earlier = event(team, TeamEventType.GAME, "2026-10-03T09:00:00Z", "2026-10-03T10:30:00Z")
        val unrecorded = event(team, TeamEventType.GAME, "2026-11-07T09:00:00Z", "2026-11-07T10:30:00Z")
        listOf(earlier, game, unrecorded).forEachIndexed { i, g ->
            gameDetailsRepository.saveAndFlush(
                pt.adcca.model.GameDetails(g.id!!, pt.adcca.model.enums.HomeAway.HOME, "Rival $i"),
            )
        }
        record(earlier)
        record(game)

        mvc.get("/api/v1/admin/coaches/my-teams/${team.id}/games/logs") { with(coachJwt) }.andExpect {
            status { isOk() }
            jsonPath("$.length()") { value(2) }
            jsonPath("$[0].opponent") { value("Rival 0") }
            jsonPath("$[1].opponent") { value("Rival 1") }
            jsonPath("$[0].events[0].type") { value("GOAL") }
            jsonPath("$[0].halfMinutes") { value(25) }
        }
    }

    @Test
    fun `team totals corrected after the game are kept, travel with the season's logs and are checked`() {
        gameDetailsRepository.saveAndFlush(
            pt.adcca.model.GameDetails(game.id!!, pt.adcca.model.enums.HomeAway.HOME, "Rival"),
        )
        record(game)
        mvc.put("${base(game)}/stat-overrides") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"overrides":{"US.SHOTS":14,"THEM.FOULS":3}}"""
        }.andExpect {
            status { isOk() }
            jsonPath("$.overrides['US.SHOTS']") { value(14) }
        }
        mvc.get("/api/v1/admin/coaches/my-teams/${team.id}/games/logs") { with(coachJwt) }.andExpect {
            jsonPath("$[0].statOverrides['THEM.FOULS']") { value(3) }
            jsonPath("$[0].official") { value(true) }
        }
        listOf("""{"US.GOALS":2}""", """{"US.SHOTS":-1}""", """{"SHOTS":4}""").forEach { bad ->
            mvc.put("${base(game)}/stat-overrides") {
                with(coachJwt)
                contentType = MediaType.APPLICATION_JSON
                content = """{"overrides":$bad}"""
            }.andExpect { status { isBadRequest() } }
        }
    }

    @Test
    fun `a player hurt in a live game stays to record until an injury from that day, or a waiver`() {
        gameDetailsRepository.saveAndFlush(
            pt.adcca.model.GameDetails(game.id!!, pt.adcca.model.enums.HomeAway.HOME, "Rival"),
        )
        callUp(ana, rui)
        record(game)
        val hurt = { who: Athlete ->
            """{"id":"${UUID.randomUUID()}","half":2,"second":300,"seq":5,"type":"INJURY","athleteId":"${who.id}","recordedAt":"2026-10-17T09:50:00Z"}"""
        }
        mvc.post("${base(game)}/live/events") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"deviceId":"d","events":[${hurt(ana)},${hurt(rui)}]}"""
        }.andExpect { status { isOk() } }
        val toRecord = "/api/v1/admin/coaches/my-teams/${team.id}/games/injuries-to-record"
        mvc.get(toRecord) { with(coachJwt) }.andExpect {
            jsonPath("$.length()") { value(2) }
            jsonPath("$[0].opponent") { value("Rival") }
            jsonPath("$[0].half") { value(2) }
        }

        injuryRepository.saveAndFlush(pt.adcca.model.AthleteInjury(ana.id!!, java.time.LocalDate.parse("2026-10-17")))
        mvc.post("${base(game)}/injuries/${rui.id}/waive") { with(coachJwt) }
            .andExpect { status { isNoContent() } }
        mvc.get(toRecord) { with(coachJwt) }.andExpect { jsonPath("$.length()") { value(0) } }
    }

    private fun base(of: TeamEvent) = "/api/v1/admin/coaches/my-teams/${team.id}/calendar/events/${of.id}"

    private fun callUp(vararg who: Athlete) {
        mvc.put("${base(game)}/call-up") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"players":[${who.joinToString(",") { """{"athleteId":"${it.id}"}""" }}]}"""
        }.andExpect { status { isOk() } }
    }

    private fun putEffort(body: String): ResultActionsDsl = mvc.put("${base(game)}/effort") {
        with(coachJwt)
        contentType = MediaType.APPLICATION_JSON
        content = body
    }

    private fun addMedia(body: String): ResultActionsDsl = mvc.post("${base(game)}/media") {
        with(coachJwt)
        contentType = MediaType.APPLICATION_JSON
        content = body
    }

    private fun record(of: TeamEvent) {
        mvc.post("${base(of)}/live/lock") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"deviceId":"d"}"""
        }.andExpect { status { isOk() } }
        mvc.post("${base(of)}/live/events") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"deviceId":"d","events":[{"id":"${UUID.randomUUID()}","half":1,"second":60,"seq":1,"team":"US","type":"GOAL","outcome":"JOGADA","recordedAt":"2026-10-17T09:10:00Z"}]}"""
        }.andExpect { status { isOk() } }
    }

    private fun event(of: Team, type: TeamEventType, start: String, end: String): TeamEvent =
        eventRepository.saveAndFlush(TeamEvent(of.id!!, type, null, Instant.parse(start), Instant.parse(end)))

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
        newTeam.teamAthletes.forEachIndexed { i, ta -> ta.jerseyNumber = i + 1 }
        return teamRepository.saveAndFlush(newTeam)
    }

    private fun enrol(name: String, activity: Activity): Athlete {
        val parent = parentRepository.save(
            Parent(name = "$name Parent", email = "att-${System.nanoTime()}@test.com", relation = ParentRelation.MAE, nif = "999999990"),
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
