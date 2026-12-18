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
import pt.adcca.model.Season
import pt.adcca.model.Team
import pt.adcca.model.TeamStaffFunction
import pt.adcca.model.TeamStaffFunctionId
import pt.adcca.model.enums.StaffFunction
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.TeamRepository
import pt.adcca.repository.TeamStaffFunctionRepository

/** The Funções documents over HTTP, as a coach with a team this season and one from last season. */
class FunctionDocIT : IntegrationTestBase() {

    @Autowired private lateinit var context: WebApplicationContext
    @Autowired private lateinit var seasonRepository: SeasonRepository
    @Autowired private lateinit var coachRepository: CoachRepository
    @Autowired private lateinit var activityRepository: ActivityRepository
    @Autowired private lateinit var teamRepository: TeamRepository
    @Autowired private lateinit var functionRepository: TeamStaffFunctionRepository
    @Autowired private lateinit var functionDocRepository: pt.adcca.repository.FunctionDocRepository
    @Autowired private lateinit var eventRepository: pt.adcca.repository.TeamEventRepository

    private lateinit var mvc: MockMvc
    private lateinit var me: Coach
    private lateinit var colleague: Coach
    private lateinit var past: Coach
    private lateinit var team: Team
    private lateinit var lastYear: Team
    private lateinit var foreign: Team

    private val coachJwt = jwt().authorities(SimpleGrantedAuthority("ROLE_COACH"))

    @BeforeEach
    fun seed() {
        mvc = MockMvcBuilders.webAppContextSetup(context).apply<DefaultMockMvcBuilder>(springSecurity()).build()
        seasonRepository.saveAndFlush(Season(name = "2026/2027").apply { isActive = true })
        me = coachRepository.save(Coach(name = "Docs Me").apply { cognitoSub = "function-docs-sub" })
        colleague = coachRepository.save(Coach(name = "Docs Colleague"))
        past = coachRepository.save(Coach(name = "Docs Past"))
        team = teamOf("Iniciados A", "2026/2027", me, colleague)
        lastYear = teamOf("Infantis A", "2025/2026", me, past)
        foreign = teamOf("Juvenis", "2026/2027", coachRepository.save(Coach(name = "Docs Other")))
        function(team, me, StaffFunction.TREINADOR_PRINCIPAL)
        function(team, colleague, StaffFunction.DELEGADO)
        function(lastYear, me, StaffFunction.TREINADOR_PRINCIPAL)
        function(lastYear, past, StaffFunction.FISIOTERAPEUTA)
    }

    @Test
    fun `an unsaved game document starts with the usual moments and a column per staff member`() {
        mvc.get(path(team, "game")) { with(coachJwt) }.andExpect {
            status { isOk() }
            jsonPath("$.version") { doesNotExist() }
            jsonPath("$.moments.length()") { value(4) }
            jsonPath("$.moments[0].name") { value("Pré-jogo") }
            jsonPath("$.columns.length()") { value(2) }
            jsonPath("$.columns[?(@.name=='Docs Colleague')].functions[0].function") { value("DELEGADO") }
        }
    }

    @Test
    fun `saving stores the tasks and returns a version to send back`() {
        val saved = save(team, "game", null, tasks = listOf("Levar coletes"))
        saved.andExpect {
            status { isOk() }
            jsonPath("$.version") { value(0) }
            jsonPath("$.cells.m1['${me.id}'][0]") { value("Levar coletes") }
            jsonPath("$.updatedByName") { value("Docs Me") }
        }
        mvc.get(path(team, "game")) { with(coachJwt) }.andExpect {
            jsonPath("$.cells.m1['${me.id}'][0]") { value("Levar coletes") }
        }
    }

    @Test
    fun `a second save from a stale version is refused naming who changed it`() {
        save(team, "game", null, tasks = listOf("A")).andExpect { status { isOk() } }
        save(team, "game", null, tasks = listOf("B")).andExpect {
            status { isConflict() }
            jsonPath("$.detail") { value(org.hamcrest.Matchers.containsString("Docs Me")) }
        }
        save(team, "game", 0, tasks = listOf("C")).andExpect {
            status { isOk() }
            jsonPath("$.version") { value(1) }
        }
    }

    @Test
    fun `game and training documents are separate`() {
        save(team, "game", null, tasks = listOf("Jogo")).andExpect { status { isOk() } }
        mvc.get(path(team, "training")) { with(coachJwt) }.andExpect {
            status { isOk() }
            jsonPath("$.version") { doesNotExist() }
            jsonPath("$.cells.m1") { doesNotExist() }
        }
    }

    @Test
    fun `a person added to the team later gets a column and one who left disappears`() {
        save(team, "game", null, tasks = listOf("A")).andExpect { status { isOk() } }
        val newcomer = coachRepository.save(Coach(name = "Docs Newcomer"))
        team.coaches.add(newcomer)
        team.coaches.removeIf { it.id == colleague.id }
        teamRepository.saveAndFlush(team)
        function(team, newcomer, StaffFunction.ANALISTA)

        mvc.get(path(team, "game")) { with(coachJwt) }.andExpect {
            jsonPath("$.columns[?(@.name=='Docs Newcomer')]") { isNotEmpty() }
            jsonPath("$.columns[?(@.name=='Docs Colleague')]") { isEmpty() }
        }
    }

    @Test
    fun `another coach's team of the same sport is read, never changed`() {
        mvc.get(path(foreign, "game")) { with(coachJwt) }.andExpect { status { isOk() } }
        save(foreign, "game", null, tasks = listOf("x")).andExpect { status { isForbidden() } }
    }

    @Test
    fun `an unknown kind is not found`() {
        mvc.get(path(team, "whatever")) { with(coachJwt) }.andExpect { status { isNotFound() } }
    }

    @Test
    fun `copying from a team of another season keeps present people and vacates the others`() {
        // Last season's document: my column, and the physio's, who is not on this year's team.
        functionDocRepository.saveAndFlush(
            pt.adcca.model.FunctionDoc(
                teamId = lastYear.id!!,
                kind = pt.adcca.model.enums.FunctionDocKind.GAME,
                content = pt.adcca.model.FunctionDocContent(
                    moments = listOf(pt.adcca.model.FunctionMoment("m1", "Pré-jogo")),
                    columns = listOf(
                        pt.adcca.model.FunctionColumn(me.id.toString(), me.id),
                        pt.adcca.model.FunctionColumn(this.past.id.toString(), this.past.id),
                    ),
                    cells = mapOf("m1" to mapOf(
                        me.id.toString() to listOf("Dirigir"),
                        this.past.id.toString() to listOf("Tratar lesões"),
                    )),
                    notes = "Do ano passado",
                ),
            ),
        )
        // A past season stays as it was left, even for its own coach.
        save(lastYear, "game", null, tasks = listOf("x")).andExpect { status { isForbidden() } }

        mvc.get("${path(team, "game")}/sources") { with(coachJwt) }.andExpect {
            status { isOk() }
            jsonPath("$.length()") { value(1) }
            jsonPath("$[0].teamName") { value("Infantis A") }
            jsonPath("$[0].season") { value("2025/2026") }
        }

        mvc.post("${path(team, "game")}/copy") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"sourceTeamId":"${lastYear.id}"}"""
        }.andExpect {
            status { isOk() }
            jsonPath("$.notes") { value("Do ano passado") }
            jsonPath("$.cells.m1['${me.id}'][0]") { value("Dirigir") }
            jsonPath("$.columns[?(@.vacant==true)].name") { value(org.hamcrest.Matchers.hasItem("Fisioterapeuta")) }
        }
    }

    @Test
    fun `copying from a colleague's team gives each column to this team's person with that role`() {
        // A colleague's team I was never on: its delegate's tasks go to this team's delegate.
        val theirs = coachRepository.save(Coach(name = "Docs Their Delegate"))
        foreign.coaches.add(theirs)
        foreign = teamRepository.saveAndFlush(foreign)
        function(foreign, theirs, StaffFunction.DELEGADO)
        functionDocRepository.saveAndFlush(
            pt.adcca.model.FunctionDoc(
                teamId = foreign.id!!,
                kind = pt.adcca.model.enums.FunctionDocKind.GAME,
                content = pt.adcca.model.FunctionDocContent(
                    moments = listOf(pt.adcca.model.FunctionMoment("m1", "Pré-jogo")),
                    columns = listOf(pt.adcca.model.FunctionColumn(theirs.id.toString(), theirs.id)),
                    cells = mapOf("m1" to mapOf(theirs.id.toString() to listOf("Ficha de jogo"))),
                ),
            ),
        )

        mvc.get("${path(team, "game")}/sources") { with(coachJwt) }.andExpect {
            jsonPath("$[?(@.teamName=='Juvenis')].coaches[*]") {
                value(org.hamcrest.Matchers.hasItem("Docs Other"))
            }
        }
        mvc.post("${path(team, "game")}/copy") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"sourceTeamId":"${foreign.id}"}"""
        }.andExpect {
            status { isOk() }
            jsonPath("$.cells.m1['${colleague.id}'][0]") { value("Ficha de jogo") }
        }
    }

    @Test
    fun `copying from a team with no document is not found`() {
        mvc.post("${path(team, "game")}/copy") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"sourceTeamId":"${lastYear.id}"}"""
        }.andExpect { status { isNotFound() } }
    }

    @Test
    fun `a game uses the team's document until it gets a version of its own`() {
        save(team, "game", null, tasks = listOf("Do clube")).andExpect { status { isOk() } }
        val game = game(team)

        mvc.get("${path(team, "game")}?eventId=${game.id}") { with(coachJwt) }.andExpect {
            status { isOk() }
            jsonPath("$.override") { value(false) }
            jsonPath("$.version") { doesNotExist() }
            jsonPath("$.cells.m1['${me.id}'][0]") { value("Do clube") }
        }

        putPath(
            "${path(team, "game")}?eventId=${game.id}",
            """{"version":null,"moments":[{"id":"m1","name":"Pré-jogo"}],"columns":[{"coachId":"${me.id}"}],
               "cells":{"m1":{"${me.id}":["Só neste jogo"]}},"notes":""}""",
        ).andExpect {
            status { isOk() }
            jsonPath("$.override") { value(true) }
            jsonPath("$.version") { value(0) }
        }

        mvc.get("${path(team, "game")}?eventId=${game.id}") { with(coachJwt) }.andExpect {
            jsonPath("$.override") { value(true) }
            jsonPath("$.cells.m1['${me.id}'][0]") { value("Só neste jogo") }
        }
        // The team's own document is untouched.
        mvc.get(path(team, "game")) { with(coachJwt) }.andExpect {
            jsonPath("$.override") { value(false) }
            jsonPath("$.cells.m1['${me.id}'][0]") { value("Do clube") }
        }
    }

    @Test
    fun `dropping a game's version goes back to the team's document`() {
        save(team, "game", null, tasks = listOf("Do clube")).andExpect { status { isOk() } }
        val game = game(team)
        putPath(
            "${path(team, "game")}?eventId=${game.id}",
            """{"moments":[{"id":"m1","name":"Pré-jogo"}],"columns":[{"coachId":"${me.id}"}],"cells":{},"notes":"x"}""",
        ).andExpect { status { isOk() } }

        mvc.delete("${path(team, "game")}/override?eventId=${game.id}") { with(coachJwt) }
            .andExpect { status { isNoContent() } }
        mvc.get("${path(team, "game")}?eventId=${game.id}") { with(coachJwt) }.andExpect {
            jsonPath("$.override") { value(false) }
            jsonPath("$.cells.m1['${me.id}'][0]") { value("Do clube") }
        }
    }

    @Test
    fun `only a game of the team can have its own version`() {
        val training = eventRepository.saveAndFlush(
            pt.adcca.model.TeamEvent(
                team.id!!, pt.adcca.model.enums.TeamEventType.TRAINING, null,
                java.time.Instant.parse("2026-10-13T17:00:00Z"), java.time.Instant.parse("2026-10-13T18:00:00Z"),
            ),
        )
        mvc.get("${path(team, "game")}?eventId=${training.id}") { with(coachJwt) }.andExpect { status { isNotFound() } }
        val otherGame = game(foreign)
        mvc.get("${path(team, "game")}?eventId=${otherGame.id}") { with(coachJwt) }.andExpect { status { isNotFound() } }
    }

    private fun putPath(path: String, body: String) = mvc.put(path) {
        with(coachJwt)
        contentType = MediaType.APPLICATION_JSON
        content = body
    }

    private fun game(of: Team) = eventRepository.saveAndFlush(
        pt.adcca.model.TeamEvent(
            of.id!!, pt.adcca.model.enums.TeamEventType.GAME, null,
            java.time.Instant.parse("2026-10-17T09:00:00Z"), java.time.Instant.parse("2026-10-17T10:30:00Z"),
        ),
    )

    private fun path(of: Team, kind: String) = "/api/v1/admin/coaches/my-teams/${of.id}/functions/$kind"

    private fun save(of: Team, kind: String, version: Int?, tasks: List<String>) = put(
        of, kind,
        """{"version":${version ?: "null"},"moments":[{"id":"m1","name":"Pré-jogo"}],
           "columns":[{"coachId":"${me.id}"}],
           "cells":{"m1":{"${me.id}":[${tasks.joinToString(",") { "\"$it\"" }}]}},"notes":""}""",
    )

    private fun put(of: Team, kind: String, body: String) = mvc.put(path(of, kind)) {
        with(coachJwt)
        contentType = MediaType.APPLICATION_JSON
        content = body
    }

    private fun function(of: Team, person: Coach, function: StaffFunction) {
        functionRepository.saveAndFlush(TeamStaffFunction(TeamStaffFunctionId(of.id!!, person.id!!, function)))
    }

    private fun teamOf(name: String, season: String, vararg staff: Coach): Team {
        val activity = activityRepository.save(
            Activity(
                sport = "Futsal",
                level = name.uppercase(),
                season = season,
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
