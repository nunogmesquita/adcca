package pt.adcca.controller

import java.math.BigDecimal
import java.time.Instant
import java.time.LocalDate
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.security.core.authority.SimpleGrantedAuthority
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt
import org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.MockMvcResultMatchersDsl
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
import pt.adcca.model.GameDetails
import pt.adcca.model.Parent
import pt.adcca.model.Season
import pt.adcca.model.Team
import pt.adcca.model.TeamAthlete
import pt.adcca.model.TeamAthleteId
import pt.adcca.model.TeamEvent
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.HomeAway
import pt.adcca.model.enums.LiveState
import pt.adcca.model.enums.ParentRelation
import pt.adcca.model.enums.ResultSource
import pt.adcca.model.enums.TeamEventType
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.GameDetailsRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.TeamEventRepository
import pt.adcca.repository.TeamRepository
import pt.adcca.repository.TeamSeasonRepository

/** The live game over HTTP: its log of events, and who is recording it. */
class LiveGameIT : IntegrationTestBase() {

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
    @Autowired private lateinit var gameDetailsRepository: GameDetailsRepository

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
        val me = coachRepository.save(Coach(name = "Live Me").apply { cognitoSub = "live-game-sub" })
        val activity = activityRepository.save(activity("INICIADOS"))
        ana = enrol("Ana", activity)
        rui = enrol("Rui", activity)
        visitor = enrol("Visitante", activityRepository.save(activity("INFANTIS")))
        team = teamOf("Iniciados A", activity, me, ana, rui)
        foreign = teamOf("Juvenis", activityRepository.save(activity("JUVENIS")), coachRepository.save(Coach(name = "Live Other")))
        training = event(team, TeamEventType.TRAINING, "2026-10-13T17:00:00Z", "2026-10-13T18:30:00Z")
        game = event(team, TeamEventType.GAME, "2026-10-17T09:00:00Z", "2026-10-17T10:30:00Z")
    }

    private val deviceA = "device-a"
    private val deviceB = "device-b"

    @Test
    fun `a device takes the lock, another is refused until it takes over`() {
        lock(deviceA).andExpect {
            status { isOk() }
            jsonPath("$.heldByYou") { value(true) }
        }
        lock(deviceB).andExpect {
            status { isConflict() }
            jsonPath("$.detail") { value(org.hamcrest.Matchers.containsString("Live Me")) }
        }
        lock(deviceB, takeOver = true).andExpect {
            status { isOk() }
            jsonPath("$.heldByYou") { value(true) }
        }
        mvc.get("${live()}?deviceId=$deviceA") { with(coachJwt) }.andExpect {
            jsonPath("$.lock.heldByYou") { value(false) }
            jsonPath("$.lock.holderName") { value("Live Me") }
        }
    }

    @Test
    fun `only the device that holds the lock can send events`() {
        send(deviceA, listOf(goal(UUID.randomUUID()))).andExpect { status { isConflict() } }
        lock(deviceA)
        send(deviceB, listOf(goal(UUID.randomUUID()))).andExpect { status { isConflict() } }
        send(deviceA, listOf(goal(UUID.randomUUID()))).andExpect { status { isOk() } }
    }

    @Test
    fun `sending the same line twice changes nothing`() {
        lock(deviceA)
        val id = UUID.randomUUID()
        send(deviceA, listOf(goal(id))).andExpect { status { isOk() } }
        send(deviceA, listOf(goal(id), goal(UUID.randomUUID(), second = 700))).andExpect { status { isOk() } }
        mvc.get("${live()}?deviceId=$deviceA") { with(coachJwt) }.andExpect {
            jsonPath("$.events.length()") { value(2) }
            jsonPath("$.events[0].id") { value(id.toString()) }
            jsonPath("$.events[0].type") { value("GOAL") }
        }
    }

    @Test
    fun `events come back ordered by half, clock and the order they were recorded in`() {
        lock(deviceA)
        send(
            deviceA,
            listOf(
                goal(UUID.randomUUID(), half = 2, second = 10, seq = 4),
                goal(UUID.randomUUID(), half = 1, second = 500, seq = 2),
                goal(UUID.randomUUID(), half = 1, second = 500, seq = 1),
                goal(UUID.randomUUID(), half = 1, second = 20, seq = 3),
            ),
        )
        mvc.get("${live()}?deviceId=$deviceA") { with(coachJwt) }.andExpect {
            jsonPath("$.events[*].seq") { value(org.hamcrest.Matchers.contains(3, 1, 2, 4)) }
        }
    }

    @Test
    fun `a line needs a valid type, half, clock, team and outcome`() {
        lock(deviceA)
        val id = { UUID.randomUUID().toString() }
        val bad = listOf(
            """{"id":"${id()}","half":3,"second":10,"seq":1,"team":"US","type":"GOAL","outcome":"JOGADA","recordedAt":"2026-10-17T09:10:00Z"}""",
            """{"id":"${id()}","half":1,"second":-1,"seq":1,"team":"US","type":"GOAL","outcome":"JOGADA","recordedAt":"2026-10-17T09:10:00Z"}""",
            """{"id":"${id()}","half":1,"second":10,"seq":1,"type":"GOAL","outcome":"JOGADA","recordedAt":"2026-10-17T09:10:00Z"}""",
            """{"id":"${id()}","half":1,"second":10,"seq":1,"team":"US","type":"SHOT","recordedAt":"2026-10-17T09:10:00Z"}""",
            """{"id":"${id()}","half":1,"second":10,"seq":1,"team":"US","type":"GOAL","outcome":"NOPE","recordedAt":"2026-10-17T09:10:00Z"}""",
            """{"id":"${id()}","half":1,"second":10,"seq":1,"team":"US","type":"FOUL","outcome":"x","recordedAt":"2026-10-17T09:10:00Z"}""",
        )
        bad.forEach { line ->
            mvc.post("${live()}/events") {
                with(coachJwt)
                contentType = MediaType.APPLICATION_JSON
                content = """{"deviceId":"$deviceA","events":[$line]}"""
            }.andExpect(refusedOne)
        }
    }

    @Test
    fun `a goal can wait for its origin and be completed later`() {
        lock(deviceA)
        mvc.put("/api/v1/admin/coaches/my-teams/${team.id}/calendar/events/${game.id}/call-up") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"players":[{"athleteId":"${ana.id}"},{"athleteId":"${rui.id}"}]}"""
        }.andExpect { status { isOk() } }
        val id = UUID.randomUUID()
        mvc.post("${live()}/events") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"deviceId":"$deviceA","events":[{"id":"$id","half":1,"second":10,"seq":1,"team":"US",
                "type":"GOAL","recordedAt":"2026-10-17T09:10:00Z"}]}"""
        }.andExpect { jsonPath("$.refused.length()") { value(0) } }
        mvc.put("${live()}/events/$id?deviceId=$deviceA") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"id":"$id","half":1,"second":10,"seq":1,"team":"US","type":"GOAL",
                "outcome":"CONTRA_ATAQUE","athleteId":"${ana.id}","details":{"assistId":"${rui.id}"},
                "recordedAt":"2026-10-17T09:10:00Z"}"""
        }.andExpect { status { is2xxSuccessful() } }
        mvc.get("${live()}?deviceId=$deviceA") { with(coachJwt) }.andExpect {
            jsonPath("$.events[0].outcome") { value("CONTRA_ATAQUE") }
            jsonPath("$.events[0].details.assistId") { value(rui.id.toString()) }
        }
    }

    @Test
    fun `the tactic comes from the team's list, places name called-up players, and old Observador lines are refused`() {
        lock(deviceA)
        mvc.put("/api/v1/admin/coaches/my-teams/${team.id}/calendar/events/${game.id}/call-up") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"players":[{"athleteId":"${ana.id}"},{"athleteId":"${rui.id}"}]}"""
        }.andExpect { status { isOk() } }
        val base = """"half":1,"second":10,"seq":1,"recordedAt":"2026-10-17T09:10:00Z""""
        val good = listOf(
            """{"id":"${UUID.randomUUID()}",$base,"type":"TACTIC","details":{"tactic":"GR+4x0"}}""",
            """{"id":"${UUID.randomUUID()}",$base,"type":"LAYOUT","details":{"layout":["${rui.id}","${ana.id}"]}}""",
        )
        val bad = listOf(
            """{"id":"${UUID.randomUUID()}",$base,"type":"TACTIC","details":{"tactic":"1-2-1"}}""",
            """{"id":"${UUID.randomUUID()}",$base,"type":"LAYOUT","details":{"layout":["${UUID.randomUUID()}"]}}""",
            """{"id":"${UUID.randomUUID()}",$base,"type":"LAYOUT"}""",
            """{"id":"${UUID.randomUUID()}",$base,"team":"US","type":"RECOVERY"}""",
            """{"id":"${UUID.randomUUID()}",$base,"team":"THEM","type":"GOAL","details":{"principle":"NOPE"}}""",
        )
        mvc.post("${live()}/events") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"deviceId":"$deviceA","events":[${(good + bad).joinToString(",")}]}"""
        }.andExpect { jsonPath("$.refused.length()") { value(bad.size) } }
    }

    @Test
    fun `a refused line is reported on its own and the rest of the batch goes in`() {
        lock(deviceA)
        val good = UUID.randomUUID()
        val bad = UUID.randomUUID()
        val line = """{"id":"$bad","half":3,"second":10,"seq":1,"team":"US","type":"GOAL","outcome":"JOGADA","recordedAt":"2026-10-17T09:10:00Z"}"""
        send(deviceA, listOf(line, goal(good))).andExpect {
            status { isOk() }
            jsonPath("$.refused.length()") { value(1) }
            jsonPath("$.refused[0].id") { value(bad.toString()) }
            jsonPath("$.refused[0].message") { value("Evento inválido: parte.") }
        }
        mvc.get("${live()}?deviceId=$deviceA") { with(coachJwt) }.andExpect {
            jsonPath("$.events.length()") { value(1) }
            jsonPath("$.events[0].id") { value(good.toString()) }
        }
    }

    @Test
    fun `a batch over the limit is refused whole`() {
        lock(deviceA)
        send(deviceA, List(201) { goal(UUID.randomUUID()) }).andExpect { status { isBadRequest() } }
    }

    @Test
    fun `a shot may be on target, off, on the post, saved or blocked, and nothing else`() {
        lock(deviceA)
        val shot = { outcome: String ->
            """{"id":"${UUID.randomUUID()}","half":1,"second":10,"seq":1,"team":"US","type":"SHOT","outcome":"$outcome","recordedAt":"2026-10-17T09:10:00Z"}"""
        }
        post("${live()}/events", """{"deviceId":"$deviceA","events":[${shot("ENQUADRADO")}]}""").andExpect { status { isOk() } }
        post("${live()}/events", """{"deviceId":"$deviceA","events":[${shot("POSTE")}]}""").andExpect { status { isOk() } }
        post("${live()}/events", """{"deviceId":"$deviceA","events":[${shot("TRAVE")}]}""").andExpect(refusedOne)
    }

    @Test
    fun `lineup and substitutions name athletes from the call-up`() {
        lock(deviceA)
        // Nobody is called up yet, so naming an athlete is refused.
        post(
            "${live()}/events",
            """{"deviceId":"$deviceA","events":[{"id":"${UUID.randomUUID()}","half":1,"second":0,"seq":1,"type":"STARTER","athleteId":"${ana.id}","recordedAt":"2026-10-17T09:00:00Z"}]}""",
        ).andExpect(refusedOne)

        mvc.put("/api/v1/admin/coaches/my-teams/${team.id}/calendar/events/${game.id}/call-up") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"players":[{"athleteId":"${ana.id}"},{"athleteId":"${rui.id}"}]}"""
        }.andExpect { status { isOk() } }

        post(
            "${live()}/events",
            """{"deviceId":"$deviceA","events":[
              {"id":"${UUID.randomUUID()}","half":1,"second":0,"seq":1,"type":"STARTER","athleteId":"${ana.id}","recordedAt":"2026-10-17T09:00:00Z"},
              {"id":"${UUID.randomUUID()}","half":1,"second":300,"seq":2,"type":"SUBSTITUTION","athleteId":"${ana.id}","athleteInId":"${rui.id}","recordedAt":"2026-10-17T09:05:00Z"}
            ]}""",
        ).andExpect { status { isOk() } }
        // An athlete outside the call-up is refused.
        post(
            "${live()}/events",
            """{"deviceId":"$deviceA","events":[{"id":"${UUID.randomUUID()}","half":1,"second":0,"seq":1,"type":"STARTER","athleteId":"${visitor.id}","recordedAt":"2026-10-17T09:00:00Z"}]}""",
        ).andExpect(refusedOne)
        // A substitution needs both players.
        post(
            "${live()}/events",
            """{"deviceId":"$deviceA","events":[{"id":"${UUID.randomUUID()}","half":1,"second":9,"seq":1,"type":"SUBSTITUTION","athleteId":"${ana.id}","recordedAt":"2026-10-17T09:00:00Z"}]}""",
        ).andExpect(refusedOne)
    }

    @Test
    fun `an injury names one called-up player`() {
        lock(deviceA)
        mvc.put("/api/v1/admin/coaches/my-teams/${team.id}/calendar/events/${game.id}/call-up") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"players":[{"athleteId":"${ana.id}"}]}"""
        }.andExpect { status { isOk() } }
        val injury = { who: String ->
            """{"id":"${UUID.randomUUID()}","half":1,"second":400,"seq":3,"type":"INJURY",$who"recordedAt":"2026-10-17T09:07:00Z"}"""
        }
        send(deviceA, listOf(injury(""""athleteId":"${ana.id}","""))).andExpect { status { isOk() } }
        send(deviceA, listOf(injury(""))).andExpect(refusedOne)
        send(deviceA, listOf(injury(""""athleteId":"${visitor.id}","""))).andExpect(refusedOne)
    }

    @Test
    fun `an own goal has no player`() {
        lock(deviceA)
        mvc.put("/api/v1/admin/coaches/my-teams/${team.id}/calendar/events/${game.id}/call-up") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"players":[{"athleteId":"${ana.id}"}]}"""
        }
        post(
            "${live()}/events",
            """{"deviceId":"$deviceA","events":[{"id":"${UUID.randomUUID()}","half":1,"second":9,"seq":1,"team":"US","type":"GOAL","outcome":"AUTOGOLO","athleteId":"${ana.id}","recordedAt":"2026-10-17T09:00:00Z"}]}""",
        ).andExpect(refusedOne)
    }

    @Test
    fun `a line can be corrected and removed by the recording device`() {
        lock(deviceA)
        val id = UUID.randomUUID()
        send(deviceA, listOf(goal(id)))

        mvc.put("${live()}/events/$id?deviceId=$deviceA") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"half":2,"second":15,"seq":1,"team":"THEM","type":"GOAL","outcome":"PENALTI","recordedAt":"2026-10-17T09:10:00Z"}"""
        }.andExpect { status { isNoContent() } }
        mvc.get("${live()}?deviceId=$deviceA") { with(coachJwt) }.andExpect {
            jsonPath("$.events[0].team") { value("THEM") }
            jsonPath("$.events[0].outcome") { value("PENALTI") }
            jsonPath("$.events[0].half") { value(2) }
        }

        mvc.delete("${live()}/events/$id?deviceId=$deviceB") { with(coachJwt) }.andExpect { status { isConflict() } }
        mvc.delete("${live()}/events/$id?deviceId=$deviceA") { with(coachJwt) }.andExpect { status { isNoContent() } }
        mvc.get("${live()}?deviceId=$deviceA") { with(coachJwt) }.andExpect { jsonPath("$.events.length()") { value(0) } }
    }

    @Test
    fun `the recording device can start the log again from nothing`() {
        lock(deviceA)
        send(deviceA, listOf(goal(UUID.randomUUID()), goal(UUID.randomUUID())))

        mvc.delete("${live()}/events?deviceId=$deviceB") { with(coachJwt) }.andExpect { status { isConflict() } }
        mvc.delete("${live()}/events?deviceId=$deviceA") { with(coachJwt) }.andExpect { status { isNoContent() } }
        mvc.get("${live()}?deviceId=$deviceA") { with(coachJwt) }.andExpect { jsonPath("$.events.length()") { value(0) } }
    }

    @Test
    fun `the live record writes the result goal by goal, and a reset takes it away`() {
        gameDetailsRepository.save(GameDetails(game.id!!, HomeAway.HOME, "Rivais"))
        lock(deviceA)
        send(deviceA, listOf(clock("KICKOFF", 0), goal(UUID.randomUUID()), goal(UUID.randomUUID(), second = 700)))
        gameDetailsRepository.findByEventId(game.id!!)!!.let {
            assertEquals(2, it.goalsFor)
            assertEquals(0, it.goalsAgainst)
            assertEquals(ResultSource.LIVE, it.resultSource)
            assertEquals(LiveState.IN_PROGRESS, it.liveState)
        }
        send(deviceA, listOf(clock("FINISH", 1500, half = 2)))
        assertEquals(LiveState.FINISHED, gameDetailsRepository.findByEventId(game.id!!)!!.liveState)

        mvc.delete("${live()}/events?deviceId=$deviceA") { with(coachJwt) }.andExpect { status { isNoContent() } }
        gameDetailsRepository.findByEventId(game.id!!)!!.let {
            assertNull(it.goalsFor)
            assertNull(it.resultSource)
            assertEquals(LiveState.NONE, it.liveState)
        }
    }

    @Test
    fun `a typed result is never overwritten until the coach hands it to the live record`() {
        gameDetailsRepository.save(
            GameDetails(game.id!!, HomeAway.HOME, "Rivais").apply {
                goalsFor = 5
                goalsAgainst = 1
                resultSource = ResultSource.TYPED
            },
        )
        lock(deviceA)
        send(deviceA, listOf(clock("KICKOFF", 0), goal(UUID.randomUUID())))
        assertEquals(5, gameDetailsRepository.findByEventId(game.id!!)!!.goalsFor)

        mvc.put("${live()}/result-source") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"source":"LIVE"}"""
        }.andExpect { status { isNoContent() } }
        gameDetailsRepository.findByEventId(game.id!!)!!.let {
            assertEquals(1, it.goalsFor)
            assertEquals(0, it.goalsAgainst)
            assertEquals(ResultSource.LIVE, it.resultSource)
        }
    }

    @Test
    fun `after the game a goal can be added as a correction, and the result follows`() {
        gameDetailsRepository.save(GameDetails(game.id!!, HomeAway.HOME, "Rivais"))
        lock(deviceA)
        send(deviceA, listOf(clock("KICKOFF", 0), clock("FINISH", 1500, half = 2)))
        mvc.delete("${live()}/lock?deviceId=$deviceA") { with(coachJwt) }
        val id = UUID.randomUUID()
        mvc.put("${live()}/events/$id?deviceId=$deviceB") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = goal(id)
        }.andExpect { status { isNoContent() } }
        assertEquals(1, gameDetailsRepository.findByEventId(game.id!!)!!.goalsFor)
    }

    @Test
    fun `a game left running is ended from the alerts at the end of its half, never while another device records`() {
        gameDetailsRepository.save(GameDetails(game.id!!, HomeAway.HOME, "Rivais"))
        mvc.post("${live()}/finish") { with(coachJwt) }.andExpect { status { isBadRequest() } }
        lock(deviceA)
        send(
            deviceA,
            listOf(clock("KICKOFF", 0), goal(UUID.randomUUID()), clock("END_HALF", 1500), clock("KICKOFF", 0, half = 2)),
        )
        mvc.post("${live()}/finish") { with(coachJwt) }.andExpect { status { isConflict() } }

        mvc.delete("${live()}/lock?deviceId=$deviceA") { with(coachJwt) }
        mvc.post("${live()}/finish") { with(coachJwt) }.andExpect { status { isNoContent() } }
        mvc.post("${live()}/finish") { with(coachJwt) }.andExpect { status { isNoContent() } }
        gameDetailsRepository.findByEventId(game.id!!)!!.let {
            assertEquals(LiveState.FINISHED, it.liveState)
            assertEquals(1, it.goalsFor)
        }
        mvc.get("${live()}?deviceId=$deviceA") { with(coachJwt) }.andExpect {
            jsonPath("$.events[?(@.type=='FINISH')]") { value(org.hamcrest.Matchers.hasSize<Any>(1)) }
            jsonPath("$.events[-1:].type") { value(org.hamcrest.Matchers.contains("FINISH")) }
            jsonPath("$.events[-1:].half") { value(org.hamcrest.Matchers.contains(2)) }
            jsonPath("$.events[-1:].second") { value(org.hamcrest.Matchers.contains(1500)) }
        }
    }

    @Test
    fun `after the lock is released anyone can correct`() {
        lock(deviceA)
        val id = UUID.randomUUID()
        send(deviceA, listOf(goal(id)))
        mvc.delete("${live()}/lock?deviceId=$deviceA") { with(coachJwt) }.andExpect { status { isNoContent() } }
        mvc.delete("${live()}/events/$id?deviceId=$deviceB") { with(coachJwt) }.andExpect { status { isNoContent() } }
    }

    @Test
    fun `only games, and only the team's own, have a live log`() {
        mvc.get("/api/v1/admin/coaches/my-teams/${team.id}/calendar/events/${training.id}/live") { with(coachJwt) }
            .andExpect { status { isBadRequest() } }
        // Another coach's team is read, but this game is not one of its games.
        mvc.get("/api/v1/admin/coaches/my-teams/${foreign.id}/calendar/events/${game.id}/live") { with(coachJwt) }
            .andExpect { status { isNotFound() } }
        val theirs = event(foreign, TeamEventType.GAME, "2026-10-21T09:00:00Z", "2026-10-21T10:30:00Z")
        post(
            "/api/v1/admin/coaches/my-teams/${foreign.id}/calendar/events/${theirs.id}/live/lock",
            """{"deviceId":"d1"}""",
        ).andExpect { status { isForbidden() } }
        lockWithoutDevice().andExpect { status { isBadRequest() } }
    }

    private fun live() = "/api/v1/admin/coaches/my-teams/${team.id}/calendar/events/${game.id}/live"

    private fun lock(device: String, takeOver: Boolean = false): ResultActionsDsl =
        post("${live()}/lock", """{"deviceId":"$device","takeOver":$takeOver}""")

    private fun lockWithoutDevice(): ResultActionsDsl = post("${live()}/lock", """{}""")

    private fun clock(type: String, second: Int, half: Int = 1) =
        """{"id":"${UUID.randomUUID()}","half":$half,"second":$second,"seq":0,"type":"$type","recordedAt":"2026-10-17T09:00:00Z"}"""

    private fun goal(id: UUID, half: Int = 1, second: Int = 600, seq: Long = 1) =
        """{"id":"$id","half":$half,"second":$second,"seq":$seq,"team":"US","type":"GOAL","outcome":"JOGADA","recordedAt":"2026-10-17T09:10:00Z"}"""

    private val refusedOne: MockMvcResultMatchersDsl.() -> Unit = {
        status { isOk() }
        jsonPath("$.refused.length()") { value(1) }
    }

    private fun send(device: String, lines: List<String>): ResultActionsDsl =
        post("${live()}/events", """{"deviceId":"$device","events":[${lines.joinToString(",")}]}""")

    private fun post(path: String, body: String): ResultActionsDsl = mvc.post(path) {
        with(coachJwt)
        contentType = MediaType.APPLICATION_JSON
        content = body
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
