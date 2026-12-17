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
import pt.adcca.model.DiagramFrame
import pt.adcca.model.TacticalMove
import pt.adcca.model.Team
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.TacticalMoveRepository
import pt.adcca.repository.TeamRepository

/** A team's caderno over HTTP: the starting chapters, saving, copying another, and who may edit its moves. */
class PlaybookIT : IntegrationTestBase() {

    @Autowired private lateinit var context: WebApplicationContext
    @Autowired private lateinit var coachRepository: CoachRepository
    @Autowired private lateinit var activityRepository: ActivityRepository
    @Autowired private lateinit var teamRepository: TeamRepository
    @Autowired private lateinit var moveRepository: TacticalMoveRepository

    private lateinit var mvc: MockMvc
    private lateinit var team: Team
    private lateinit var lastSeason: Team
    private lateinit var notMine: Team
    private lateinit var volleyball: Team
    private lateinit var move: TacticalMove
    private lateinit var me: Coach

    private val coachJwt = jwt().jwt { it.subject("playbook-sub") }.authorities(SimpleGrantedAuthority("ROLE_COACH"))

    @BeforeEach
    fun seed() {
        mvc = MockMvcBuilders.webAppContextSetup(context).apply<DefaultMockMvcBuilder>(springSecurity()).build()
        coachRepository.findAll().forEach {
            it.cognitoSub = null
            coachRepository.save(it)
        }
        me = coachRepository.save(Coach(name = "Caderno Me").apply { cognitoSub = "playbook-sub" })
        val other = coachRepository.save(Coach(name = "Caderno Other"))
        team = teamOf("Iniciados A", "Futsal", "2026/2027", me)
        lastSeason = teamOf("Iniciados A", "Futsal", "2025/2026", me)
        notMine = teamOf("Juvenis A", "Futsal", "2026/2027", other)
        volleyball = teamOf("Sub-14", "Voleibol", "2026/2027", me)
        move = moveRepository.save(
            TacticalMove("Canto 1", "ESQUEMAS_TATICOS", frames = listOf(DiagramFrame()), createdBy = other.id),
        )
    }

    @Test
    fun `a team starts from the eight chapters and saves its own`() {
        mvc.get(base(team)) { with(coachJwt) }.andExpect {
            status { isOk() }
            jsonPath("$.exists") { value(false) }
            jsonPath("$.title") { value("Caderno tático 2026/2027") }
            jsonPath("$.chapters.length()") { value(8) }
            jsonPath("$.chapters[3].title") { value("Saída de bola e saída de pressão") }
            jsonPath("$.chapters[3].principles.length()") { value(0) }
        }
        save(team, chapters(), version = null).andExpect {
            status { isOk() }
            jsonPath("$.exists") { value(true) }
            jsonPath("$.version") { value(0) }
            jsonPath("$.chapters[0].moves[0].title") { value("Canto 1") }
            jsonPath("$.chapters[0].principles[0]") { value("Alguém fica a proteger a baliza") }
        }
        save(team, chapters(), version = 0, title = "Caderno 2026/27").andExpect { status { isOk() } }
        save(team, chapters(), version = 0, title = "Outro").andExpect { status { isConflict() } }
    }

    @Test
    fun `refuses unknown moves, other teams and other sports`() {
        save(team, chapters(moveId = "00000000-0000-0000-0000-000000000000"), null)
            .andExpect { status { isBadRequest() } }
        // Another coach's futsal caderno is read, never changed.
        mvc.get(base(notMine)) { with(coachJwt) }.andExpect { status { isOk() } }
        save(notMine, chapters(), null).andExpect { status { isForbidden() } }
        mvc.get(base(volleyball)) { with(coachJwt) }.andExpect { status { isBadRequest() } }
    }

    @Test
    fun `imports another futsal team's caderno, replacing this team's, and leaves out deleted moves`() {
        save(lastSeason, chapters(), null).andExpect { status { isOk() } }
        save(team, chapters(), null, title = "O meu").andExpect { status { isOk() } }
        mvc.get("${base(team)}/sources") { with(coachJwt) }.andExpect {
            jsonPath("$.length()") { value(1) }
            jsonPath("$[0].season") { value("2025/2026") }
            jsonPath("$[0].coaches[0]") { value("Caderno Me") }
        }
        mvc.post("${base(team)}/copy?from=${lastSeason.id}") { with(coachJwt) }.andExpect {
            status { isCreated() }
            jsonPath("$.title") { value("Caderno tático 2026/2027") }
            jsonPath("$.chapters[0].moves[0].id") { value(move.id.toString()) }
            jsonPath("$.droppedMoves") { value(0) }
        }

        moveRepository.delete(move)
        mvc.post("${base(team)}/copy?from=${lastSeason.id}") { with(coachJwt) }.andExpect {
            status { isCreated() }
            jsonPath("$.chapters[0].moves.length()") { value(0) }
            jsonPath("$.droppedMoves") { value(1) }
        }
    }

    @Test
    fun `imports from a colleague's team, but not from another sport or a team with no caderno`() {
        mvc.post("${base(team)}/copy?from=${notMine.id}") { with(coachJwt) }.andExpect { status { isNotFound() } }
        mvc.post("${base(team)}/copy?from=${volleyball.id}") { with(coachJwt) }.andExpect { status { isBadRequest() } }
        mvc.post("${base(team)}/copy?from=${team.id}") { with(coachJwt) }.andExpect { status { isBadRequest() } }
    }

    @Test
    fun `the staff of a team showing a move may edit it`() {
        mvc.get("/api/v1/coach/moves/${move.id}") { with(coachJwt) }.andExpect { jsonPath("$.canEdit") { value(false) } }
        save(team, chapters(), null).andExpect { status { isOk() } }
        mvc.get("/api/v1/coach/moves/${move.id}") { with(coachJwt) }.andExpect { jsonPath("$.canEdit") { value(true) } }
        mvc.put("/api/v1/coach/moves/${move.id}") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"title":"Canto curto","moment":"ESQUEMAS_TATICOS","frames":[{"view":"HALF_ATTACK","items":[]}]}"""
        }.andExpect {
            status { isOk() }
            jsonPath("$.currentVersion") { value(2) }
        }
    }

    @Test
    fun `an author cannot delete a move while a caderno shows it`() {
        val mine = moveRepository.save(
            TacticalMove("Lateral 1", "ESQUEMAS_TATICOS", frames = listOf(DiagramFrame()), createdBy = me.id),
        )
        save(team, chapters(moveId = mine.id.toString()), null).andExpect { status { isOk() } }
        mvc.delete("/api/v1/coach/moves/${mine.id}") { with(coachJwt) }.andExpect { status { isConflict() } }
        save(team, "[]", 0).andExpect { status { isOk() } }
        mvc.delete("/api/v1/coach/moves/${mine.id}") { with(coachJwt) }.andExpect { status { isNoContent() } }
    }

    private fun chapters(moveId: String = move.id.toString()) = """
        [{"id":"bp","title":"Bolas paradas ofensivas","principles":["Alguém fica a proteger a baliza"," "],
          "moveIds":["$moveId"]}]
    """.trimIndent()

    private fun save(of: Team, chapters: String, version: Long?, title: String = "Caderno tático"): ResultActionsDsl =
        mvc.put(base(of)) {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"version":${version ?: "null"},"title":"$title","chapters":$chapters}"""
        }

    private fun base(of: Team) = "/api/v1/admin/coaches/my-teams/${of.id}/playbook"

    private fun teamOf(name: String, sport: String, season: String, coach: Coach): Team {
        val activity = activityRepository.save(
            Activity(
                sport = sport,
                level = "INICIADOS",
                season = season,
                price = BigDecimal("30.00"),
                location = "Pavilhão",
                program = "Regular",
            ),
        )
        val newTeam = Team(name = name, activity = activity)
        newTeam.coaches.add(coach)
        return teamRepository.saveAndFlush(newTeam)
    }
}
