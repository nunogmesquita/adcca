package pt.adcca.controller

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
import pt.adcca.model.Coach
import pt.adcca.model.DiagramFrame
import pt.adcca.model.TacticalMove
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.TacticalMoveRepository

/** The library of tactical moves over HTTP: drawings checked, overwrite rights, copies and versions. */
class TacticalMoveIT : IntegrationTestBase() {

    @Autowired private lateinit var context: WebApplicationContext
    @Autowired private lateinit var coachRepository: CoachRepository
    @Autowired private lateinit var moveRepository: TacticalMoveRepository

    private lateinit var mvc: MockMvc
    private lateinit var other: Coach

    private val coachJwt = jwt().jwt { it.subject("moves-sub") }.authorities(SimpleGrantedAuthority("ROLE_COACH"))

    private val step = """
        {"view":"FULL","note":"Passe longo","items":[
          {"kind":"PLAYER","x":1.5,"y":10,"side":"OURS","label":"GR"},
          {"kind":"PLAYER","x":22,"y":10,"side":"THEIRS","label":"4"},
          {"kind":"BALL","x":2.4,"y":10.8},
          {"kind":"ARROW","x":2.7,"y":10.5,"toX":18.8,"toY":13.6,"style":"PASS"}
        ]}
    """.trimIndent()

    private fun body(title: String = "Jogo direto no pivô", frames: String = "[$step]", extra: String = "") =
        """{"title":"$title","moment":"ORGANIZACAO_OFENSIVA","tactic":"GR+3x1",
            "keyPoints":["GR procura o pivô"," "],"frames":$frames$extra}"""

    @BeforeEach
    fun seed() {
        mvc = MockMvcBuilders.webAppContextSetup(context).apply<DefaultMockMvcBuilder>(springSecurity()).build()
        coachRepository.findAll().forEach {
            it.cognitoSub = null
            coachRepository.save(it)
        }
        coachRepository.save(Coach(name = "Moves Me").apply { cognitoSub = "moves-sub" })
        other = coachRepository.save(Coach(name = "Moves Other"))
    }

    private fun create(body: String): ResultActionsDsl = mvc.post("/api/v1/coach/moves") {
        with(coachJwt)
        contentType = MediaType.APPLICATION_JSON
        content = body
    }

    private fun idOf(result: ResultActionsDsl): String =
        Regex("\"id\":\"([^\"]+)\"").find(result.andReturn().response.contentAsString)!!.groupValues[1]

    private fun overwrite(id: Any, body: String): ResultActionsDsl = mvc.put("/api/v1/coach/moves/$id") {
        with(coachJwt)
        contentType = MediaType.APPLICATION_JSON
        content = body
    }

    private fun othersMove(): TacticalMove = moveRepository.save(
        TacticalMove("Canto 1", "ESQUEMAS_TATICOS", frames = listOf(DiagramFrame()), createdBy = other.id),
    )

    @Test
    fun `a drawn move is created, keeps only what each item uses, and lists by moment`() {
        val id = idOf(
            create(body()).andExpect {
                status { isCreated() }
                jsonPath("$.currentVersion") { value(1) }
                jsonPath("$.canEdit") { value(true) }
                jsonPath("$.keyPoints.length()") { value(1) }
                jsonPath("$.frames[0].items[3].style") { value("PASS") }
                jsonPath("$.frames[0].items[2].label") { doesNotExist() }
            },
        )
        mvc.get("/api/v1/coach/moves?moment=ORGANIZACAO_OFENSIVA") { with(coachJwt) }.andExpect {
            jsonPath("$[0].id") { value(id) }
            jsonPath("$[0].frames[0].items.length()") { value(4) }
        }
        mvc.get("/api/v1/coach/moves?moment=ESQUEMAS_TATICOS") { with(coachJwt) }
            .andExpect { jsonPath("$.length()") { value(0) } }
    }

    @Test
    fun `refuses a move with nothing drawn or a drawing that makes no sense`() {
        create(body(frames = "[]")).andExpect { status { isBadRequest() } }
        create(body().replace("ORGANIZACAO_OFENSIVA", "NADA")).andExpect { status { isBadRequest() } }
        val longLabel = step.replace("\"label\":\"GR\"", "\"label\":\"GRED\"")
        create(body(frames = "[$longLabel]")).andExpect { status { isBadRequest() } }
        val offCourt = step.replace("\"toX\":18.8", "\"toX\":55")
        create(body(frames = "[$offCourt]")).andExpect { status { isBadRequest() } }
        val material = """{"view":"FULL","items":[{"kind":"OBJECT","x":5,"y":5,"material":"CONES"}]}"""
        create(body(frames = "[$material]")).andExpect { status { isBadRequest() } }
        val joker = """{"view":"FULL","items":[{"kind":"PLAYER","x":5,"y":5,"side":"PINK","label":"J"}]}"""
        create(body(frames = "[$joker]")).andExpect { status { isBadRequest() } }
    }

    @Test
    fun `a move has up to twelve steps`() {
        fun steps(count: Int) = List(count) { step }.joinToString(",", "[", "]")
        create(body(frames = steps(12))).andExpect {
            status { isCreated() }
            jsonPath("$.frames.length()") { value(12) }
        }
        create(body(frames = steps(13))).andExpect { status { isBadRequest() } }
    }

    @Test
    fun `lists only the moves one coach drew`() {
        create(body())
        val theirs = othersMove()
        mvc.get("/api/v1/coach/moves?authorId=${other.id}") { with(coachJwt) }.andExpect {
            jsonPath("$.length()") { value(1) }
            jsonPath("$[0].id") { value(theirs.id.toString()) }
        }
    }

    @Test
    fun `a line is kept like the arrows`() {
        create(body(frames = "[${step.replace("PASS", "LINE")}]")).andExpect {
            status { isCreated() }
            jsonPath("$.frames[0].items[3].style") { value("LINE") }
            jsonPath("$.frames[0].items[3].toX") { value(18.8) }
        }
    }

    @Test
    fun `a move keeps the speed it plays at, in its versions too`() {
        val id = idOf(create(body()).andExpect { jsonPath("$.speed") { value(1.0) } })
        overwrite(id, body(extra = ""","speed":1.75""")).andExpect {
            jsonPath("$.speed") { value(1.75) }
            jsonPath("$.currentVersion") { value(2) }
        }
        overwrite(id, body(extra = ""","speed":1.75""")).andExpect { jsonPath("$.currentVersion") { value(2) } }
        mvc.post("/api/v1/coach/moves/$id/versions/1/restore") { with(coachJwt) }
            .andExpect { jsonPath("$.speed") { value(1.0) } }
        create(body(extra = ""","speed":3""")).andExpect { status { isBadRequest() } }
    }

    @Test
    fun `a player can go without letters, and a text left empty is dropped`() {
        val cleared = step.replace("\"label\":\"GR\"", "\"label\":\"\"")
            .replace("""{"kind":"BALL","x":2.4,"y":10.8}""", """{"kind":"TEXT","x":5,"y":5,"text":" "}""")
        create(body(frames = "[$cleared]")).andExpect {
            status { isCreated() }
            jsonPath("$.frames[0].items.length()") { value(3) }
            jsonPath("$.frames[0].items[0].label") { value("") }
        }
    }

    @Test
    fun `another coach's move is copied, not overwritten, and only its author deletes it`() {
        val theirs = othersMove()
        mvc.get("/api/v1/coach/moves/${theirs.id}") { with(coachJwt) }
            .andExpect { jsonPath("$.canEdit") { value(false) } }
        overwrite(theirs.id!!, body()).andExpect { status { isForbidden() } }
        mvc.delete("/api/v1/coach/moves/${theirs.id}") { with(coachJwt) }.andExpect { status { isForbidden() } }
        mvc.post("/api/v1/coach/moves/${theirs.id}/copy") { with(coachJwt) }.andExpect {
            status { isCreated() }
            jsonPath("$.forkedFromId") { value(theirs.id.toString()) }
            jsonPath("$.canEdit") { value(true) }
            jsonPath("$.title") { value("Canto 1") }
        }
    }

    @Test
    fun `an overwrite adds a version that can be restored`() {
        val id = idOf(create(body()))
        overwrite(id, body()).andExpect { jsonPath("$.currentVersion") { value(1) } }
        overwrite(id, body(title = "Saída longa")).andExpect { jsonPath("$.currentVersion") { value(2) } }
        mvc.post("/api/v1/coach/moves/$id/versions/1/restore") { with(coachJwt) }.andExpect {
            jsonPath("$.title") { value("Jogo direto no pivô") }
            jsonPath("$.currentVersion") { value(3) }
            jsonPath("$.versions.length()") { value(3) }
        }
        mvc.delete("/api/v1/coach/moves/$id") { with(coachJwt) }.andExpect { status { isNoContent() } }
    }
}
