package pt.adcca.controller

import java.math.BigDecimal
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
import pt.adcca.model.Coach
import pt.adcca.model.OpponentClub
import pt.adcca.model.Season
import pt.adcca.model.Team
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.OpponentClubRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.TeamRepository
import pt.adcca.service.GameRules
import pt.adcca.service.OpponentClubService

/** Games on the calendar: their details and result, over HTTP, as a coach of the team. */
class GameIT : IntegrationTestBase() {

    @Autowired private lateinit var context: WebApplicationContext
    @Autowired private lateinit var seasonRepository: SeasonRepository
    @Autowired private lateinit var coachRepository: CoachRepository
    @Autowired private lateinit var activityRepository: ActivityRepository
    @Autowired private lateinit var teamRepository: TeamRepository
    @Autowired private lateinit var clubRepository: OpponentClubRepository
    @Autowired private lateinit var competitionRepository: pt.adcca.repository.TeamCompetitionRepository

    private lateinit var mvc: MockMvc
    private lateinit var team: Team

    private val coachJwt = jwt().authorities(SimpleGrantedAuthority("ROLE_COACH"))

    @BeforeEach
    fun seed() {
        mvc = MockMvcBuilders.webAppContextSetup(context).apply<DefaultMockMvcBuilder>(springSecurity()).build()
        seasonRepository.saveAndFlush(Season(name = "2026/2027").apply { isActive = true })
        val me = coachRepository.save(Coach(name = "Game Me").apply { cognitoSub = "game-sub" })
        team = teamOf("Iniciados A", me)
    }

    @Test
    fun `a game is an event with its opponent, competition and half length`() {
        post(base(team), gameBody("Académico", """"halfMinutes":30,"competition":"Distrital","round":"3","official":true""")).andExpect {
            status { isCreated() }
            jsonPath("$.type") { value("GAME") }
            jsonPath("$.utNumber") { doesNotExist() }
            jsonPath("$.game.opponent") { value("Académico") }
            jsonPath("$.game.halfMinutes") { value(30) }
            jsonPath("$.game.competition") { value("Distrital") }
            jsonPath("$.game.homeAway") { value("HOME") }
            jsonPath("$.game.recordPlayers") { value(true) }
        }
    }

    @Test
    fun `an official game belongs to one of the team's competitions, which counts it in its table`() {
        val competitions = "/api/v1/admin/coaches/my-teams/${team.id}/competitions"
        val league = Regex("\"id\":\"([^\"]+)\"").find(
            post(competitions, """{"name":"Distrital","phase":"1.ª Série"}""").andReturn().response.contentAsString,
        )!!.groupValues[1]

        post(
            base(team),
            gameBody("Académico", """"official":true,"competitionId":"$league","result":{"goalsFor":3,"goalsAgainst":1}"""),
        ).andExpect {
            status { isCreated() }
            jsonPath("$.game.competitionId") { value(league) }
            jsonPath("$.game.competition") { value("Distrital") }
            jsonPath("$.game.serie") { value("1.ª Série") }
        }
        mvc.get(competitions) { with(coachJwt) }.andExpect {
            jsonPath("$[0].games") { value(1) }
            jsonPath("$[0].table.wins") { value(1) }
            jsonPath("$[0].table.goalsFor") { value(3) }
        }

        // A renamed phase reaches its games; a removed one leaves them their name.
        put("$competitions/$league", """{"name":"Distrital","phase":"Fase de Campeão"}""").andExpect { status { isOk() } }
        mvc.get("/api/v1/admin/coaches/my-teams/${team.id}/calendar?from=2026-10-01&to=2026-10-31") { with(coachJwt) }
            .andExpect { jsonPath("$.events[0].game.serie") { value("Fase de Campeão") } }
        mvc.delete("$competitions/$league") { with(coachJwt) }.andExpect { status { isNoContent() } }
        mvc.get("/api/v1/admin/coaches/my-teams/${team.id}/calendar?from=2026-10-01&to=2026-10-31") { with(coachJwt) }
            .andExpect {
                jsonPath("$.events[0].game.competition") { value("Distrital") }
                jsonPath("$.events[0].game.competitionId") { doesNotExist() }
            }
    }

    @Test
    fun `a game cannot belong to another team's competition`() {
        val other = teamOf("Juvenis A", coachRepository.save(Coach(name = "Game Other")))
        val theirs = pt.adcca.model.TeamCompetition(team = other, season = "2026/2027", competitionName = "Liga")
        val saved = competitionRepository.saveAndFlush(theirs)
        post(base(team), gameBody("Académico", """"official":true,"competitionId":"${saved.id}"""")).andExpect {
            status { isNotFound() }
        }
    }

    @Test
    fun `a friendly belongs to no competition`() {
        post(
            base(team),
            gameBody("Académico", """"competition":"Distrital","serie":"2","round":"3","official":false"""),
        ).andExpect {
            status { isCreated() }
            jsonPath("$.game.official") { value(false) }
            jsonPath("$.game.competition") { doesNotExist() }
            jsonPath("$.game.serie") { doesNotExist() }
            jsonPath("$.game.round") { doesNotExist() }
        }
    }

    @Test
    fun `a game needs an opponent and a half of 20, 25 or 30 minutes`() {
        post(base(team), """{"type":"GAME","startsAt":"2026-10-17T09:00:00Z","endsAt":"2026-10-17T10:30:00Z"}""")
            .andExpect { status { isBadRequest() } }
        val unknownClub = """{"type":"GAME","startsAt":"2026-10-17T09:00:00Z",
            "game":{"homeAway":"HOME","opponentClubId":"00000000-0000-0000-0000-000000000009"}}"""
        post(base(team), unknownClub).andExpect { status { isBadRequest() } }
        post(base(team), gameBody("Académico", """"halfMinutes":22""")).andExpect { status { isBadRequest() } }
    }

    @Test
    fun `games come back with the calendar, with their result once it is entered`() {
        val id = createGame()
        put(
            "${base(team)}/$id",
            gameBody(
                "Académico",
                """"result":{"goalsFor":4,"goalsAgainst":2,"penaltiesFor":3,"penaltiesAgainst":2}""",
                version = 0,
            ),
        ).andExpect {
            status { isOk() }
            jsonPath("$.game.result.goalsFor") { value(4) }
            jsonPath("$.game.result.penaltiesAgainst") { value(2) }
        }
        mvc.get("/api/v1/admin/coaches/my-teams/${team.id}/calendar?from=2026-10-01&to=2026-10-31") { with(coachJwt) }.andExpect {
            jsonPath("$.events[?(@.id=='$id')].game.opponent") { value("Académico") }
            jsonPath("$.events[?(@.id=='$id')].game.result.goalsAgainst") { value(2) }
        }
    }

    @Test
    fun `a negative result is refused`() {
        post(base(team), gameBody("Académico", """"result":{"goalsFor":-1}""")).andExpect { status { isBadRequest() } }
    }

    @Test
    fun `an event that stops being a game loses its details`() {
        val id = createGame()
        put(
            "${base(team)}/$id",
            """{"type":"OTHER","title":"Convívio","startsAt":"2026-10-17T09:00:00Z","endsAt":"2026-10-17T10:30:00Z","version":0}""",
        ).andExpect {
            status { isOk() }
            jsonPath("$.game") { doesNotExist() }
        }
        mvc.get("/api/v1/admin/coaches/my-teams/${team.id}/calendar?from=2026-10-01&to=2026-10-31") { with(coachJwt) }
            .andExpect { jsonPath("$.events[?(@.id=='$id')].game") { value(org.hamcrest.Matchers.contains(org.hamcrest.Matchers.nullValue())) } }
    }

    @Test
    fun `a volleyball result is typed set by set and the sets won are worked out`() {
        val me = coachRepository.findAll().first { it.cognitoSub == "game-sub" }
        val volleyball = teamOf("Infantis", me, sport = "Voleibol")
        val sets = """[{"pointsFor":25,"pointsAgainst":20},{"pointsFor":18,"pointsAgainst":25},""" +
            """{"pointsFor":25,"pointsAgainst":23},{"pointsFor":25,"pointsAgainst":10}]"""
        post(base(volleyball), gameBody("Sporting", """"result":{"goalsFor":9,"penaltiesFor":2,"sets":$sets}""")).andExpect {
            status { isCreated() }
            jsonPath("$.game.result.goalsFor") { value(3) }
            jsonPath("$.game.result.goalsAgainst") { value(1) }
            jsonPath("$.game.result.penaltiesFor") { doesNotExist() }
            jsonPath("$.game.result.sets.length()") { value(4) }
            jsonPath("$.game.result.sets[1].pointsAgainst") { value(25) }
        }
    }

    @Test
    fun `the season's results list every game with its sets and who took part`() {
        val me = coachRepository.findAll().first { it.cognitoSub == "game-sub" }
        val volleyball = teamOf("Cadetes", me, sport = "Voleibol")
        val sets = """[{"pointsFor":25,"pointsAgainst":20},{"pointsFor":25,"pointsAgainst":22}]"""
        post(base(volleyball), gameBody("Sporting", """"result":{"sets":$sets}""")).andExpect { status { isCreated() } }
        post(base(volleyball), gameBody("Leixões", "")).andExpect { status { isCreated() } }
        mvc.get("/api/v1/admin/coaches/my-teams/${volleyball.id}/games/results") { with(coachJwt) }.andExpect {
            status { isOk() }
            jsonPath("$.length()") { value(2) }
            jsonPath("$[?(@.opponent=='Sporting')].result.goalsFor") { value(2) }
            jsonPath("$[?(@.opponent=='Sporting')].result.sets[0].pointsFor") { value(25) }
            jsonPath("$[0].calledUp.length()") { value(0) }
        }
    }

    @Test
    fun `a drawn or tied volleyball result is refused`() {
        val me = coachRepository.findAll().first { it.cognitoSub == "game-sub" }
        val volleyball = teamOf("Iniciadas", me, sport = "Voleibol")
        val drawn = """[{"pointsFor":25,"pointsAgainst":20},{"pointsFor":20,"pointsAgainst":25}]"""
        val tied = """[{"pointsFor":25,"pointsAgainst":25}]"""
        post(base(volleyball), gameBody("Sporting", """"result":{"sets":$drawn}""")).andExpect { status { isBadRequest() } }
        post(base(volleyball), gameBody("Sporting", """"result":{"sets":$tied}""")).andExpect { status { isBadRequest() } }
    }

    @Test
    fun `a futsal result cannot be typed in sets`() {
        val sets = """[{"pointsFor":25,"pointsAgainst":20}]"""
        post(base(team), gameBody("Académico", """"result":{"sets":$sets}""")).andExpect { status { isBadRequest() } }
    }

    private fun gameBody(
        opponent: String,
        extra: String,
        version: Int? = null,
        startsAt: String = "2026-10-17T09:00:00Z",
        homeAway: String = "HOME",
        tbd: Boolean = false,
    ): String {
        val versionPart = version?.let { ""","version":$it""" }.orEmpty()
        val gameExtra = if (extra.isBlank()) "" else ",$extra"
        return """{"type":"GAME","startsAt":"$startsAt","timeTbd":$tbd$versionPart,
            "game":{"homeAway":"$homeAway","opponentClubId":"${club(opponent).id}"$gameExtra}}"""
    }

    private fun club(name: String, pavilion: String? = null): OpponentClub =
        clubRepository.findByNameKey(OpponentClubService.keyOf(name))
            ?: clubRepository.save(
                OpponentClub(name = name, nameKey = OpponentClubService.keyOf(name), pavilionName = pavilion),
            )

    @Test
    fun `a game lasts the sport's fixed length, whatever end is sent`() {
        post(base(team), gameBody("Académico", "")).andExpect {
            status { isCreated() }
            jsonPath("$.endsAt") { value("2026-10-17T10:30:00Z") }
        }
        val me = coachRepository.findAll().first { it.cognitoSub == "game-sub" }
        val volleyball = teamOf("Juvenis V", me, sport = "Voleibol")
        post(base(volleyball), gameBody("Académico", "")).andExpect {
            jsonPath("$.endsAt") { value("2026-10-17T11:00:00Z") }
        }
    }

    @Test
    fun `a game without a known time sits at noon Lisbon time`() {
        post(base(team), gameBody("Académico", "", startsAt = "2026-11-14T00:00:00Z", tbd = true)).andExpect {
            status { isCreated() }
            jsonPath("$.timeTbd") { value(true) }
            jsonPath("$.startsAt") { value("2026-11-14T12:00:00Z") }
        }
    }

    @Test
    fun `home games are at the club's pavilion and away games at the opponent's`() {
        club("CR Vilar", pavilion = "Pavilhão de Vilar")
        post(base(team), gameBody("CR Vilar", """"venue":"Outro sítio"""")).andExpect {
            jsonPath("$.game.venue") { value(GameRules.HOME_VENUE) }
            jsonPath("$.game.mapsLink") { value(GameRules.HOME_MAPS_URL) }
        }
        post(base(team), gameBody("CR Vilar", "", homeAway = "AWAY")).andExpect {
            jsonPath("$.game.venue") { value("Pavilhão de Vilar") }
            jsonPath("$.game.opponentInitials") { value("CV") }
            jsonPath("$.updatedByName") { value("Game Me") }
        }
    }

    @Test
    fun `a postponed game given a new date is scheduled again`() {
        val created = post(base(team), gameBody("Académico", """"status":"POSTPONED"""")).andReturn()
        val id = Regex("\"id\":\"([^\"]+)\"").find(created.response.contentAsString)!!.groupValues[1]
        put("${base(team)}/$id", gameBody("Académico", "", version = 0)).andExpect {
            jsonPath("$.game.status") { value("POSTPONED") }
        }
        put("${base(team)}/$id", gameBody("Académico", "", version = 0, startsAt = "2026-10-24T09:00:00Z")).andExpect {
            jsonPath("$.game.status") { value("SCHEDULED") }
        }
    }

    private fun createGame(): String {
        val response = post(base(team), gameBody("Académico", "")).andReturn().response.contentAsString
        return Regex("\"id\":\"([^\"]+)\"").find(response)!!.groupValues[1]
    }

    private fun base(of: Team) = "/api/v1/admin/coaches/my-teams/${of.id}/calendar/events"

    private fun put(path: String, body: String): ResultActionsDsl = mvc.put(path) {
        with(coachJwt)
        contentType = MediaType.APPLICATION_JSON
        content = body
    }

    private fun post(path: String, body: String): ResultActionsDsl = mvc.post(path) {
        with(coachJwt)
        contentType = MediaType.APPLICATION_JSON
        content = body
    }

    private fun teamOf(name: String, vararg staff: Coach, sport: String = "Futsal"): Team {
        val activity = activityRepository.save(
            Activity(
                sport = sport,
                level = name.uppercase(),
                season = "2026/2027",
                price = BigDecimal("30.00"),
                location = "Pavilhão",
                program = "Regular",
            ),
        )
        val newTeam = Team(name = name, activity = activity)
        newTeam.coaches.addAll(staff)
        return teamRepository.saveAndFlush(newTeam)
    }
}
