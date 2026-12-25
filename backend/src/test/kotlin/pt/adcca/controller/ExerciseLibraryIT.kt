package pt.adcca.controller

import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.jdbc.core.JdbcTemplate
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
import pt.adcca.model.Document
import pt.adcca.model.Exercise
import pt.adcca.model.enums.DocumentStatus
import pt.adcca.model.enums.DocumentType
import pt.adcca.model.enums.EntityType
import pt.adcca.model.enums.UtPart
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.DocumentRepository
import pt.adcca.repository.ExerciseRepository

/** The club's exercise library over HTTP: filters, overwriting with versions, restoring, diagrams. */
class ExerciseLibraryIT : IntegrationTestBase() {

    @Autowired private lateinit var context: WebApplicationContext
    @Autowired private lateinit var jdbc: JdbcTemplate
    @Autowired private lateinit var coachRepository: CoachRepository
    @Autowired private lateinit var documentRepository: DocumentRepository
    @Autowired private lateinit var exerciseRepository: ExerciseRepository

    private lateinit var mvc: MockMvc
    private lateinit var me: Coach
    private lateinit var other: Coach

    private val coachJwt = jwt().authorities(SimpleGrantedAuthority("ROLE_COACH"))

    @BeforeEach
    fun seed() {
        mvc = MockMvcBuilders.webAppContextSetup(context).apply<DefaultMockMvcBuilder>(springSecurity()).build()
        coachRepository.findAll().forEach {
            it.cognitoSub = null
            coachRepository.save(it)
        }
        me = coachRepository.save(Coach(name = "Library Me").apply { cognitoSub = "library-sub" })
        other = coachRepository.save(Coach(name = "Library Other"))
    }

    private fun create(body: String): ResultActionsDsl = mvc.post("/api/v1/coach/exercises") {
        with(coachJwt)
        contentType = MediaType.APPLICATION_JSON
        content = described(body)
    }

    /** Every library exercise has a description; bodies that are about something else get one. */
    private fun described(body: String): String =
        if ("\"description\"" in body) body else body.replaceFirst("{", "{\"description\":\"Como se joga\",")

    private fun createdId(body: String): String =
        create(body).andExpect { status { isCreated() } }.andReturn().response.contentAsString.let {
            Regex("\"id\":\"([^\"]+)\"").find(it)!!.groupValues[1]
        }

    private fun overwrite(id: String, body: String): ResultActionsDsl = mvc.put("/api/v1/coach/exercises/$id") {
        with(coachJwt)
        contentType = MediaType.APPLICATION_JSON
        content = described(body)
    }

    private fun diagram(owner: UUID, status: DocumentStatus = DocumentStatus.ACTIVE): Document =
        documentRepository.save(
            Document(
                entityType = EntityType.EXERCISE,
                entityId = owner,
                docType = DocumentType.EXERCISE_DIAGRAM,
                fileName = "d.png",
                contentType = "image/png",
                s3Key = "documents/EXERCISE/$owner/EXERCISE_DIAGRAM/${UUID.randomUUID()}.png",
                status = status,
            ),
        )

    @Test
    fun `an exercise is created with its first version and read back`() {
        val id = createdId(
            """{"name":"Rondo 4x2","part":"INITIAL","form":"Jogo reduzido","space":"20x20","players":6,
                "objectives":"Circulação de bola","durationSeconds":600,"repetitions":3,"restSeconds":60}""",
        )
        mvc.get("/api/v1/coach/exercises/$id") { with(coachJwt) }.andExpect {
            status { isOk() }
            jsonPath("$.name") { value("Rondo 4x2") }
            jsonPath("$.currentVersion") { value(1) }
            jsonPath("$.authorName") { value("Library Me") }
        }
    }

    @Test
    fun `the library lists every exercise, however many there are`() {
        exerciseRepository.saveAll((1..305).map { Exercise("Muitos $it", UtPart.MAIN, createdBy = me.id) })
        mvc.get("/api/v1/coach/exercises?authorId=${me.id}") { with(coachJwt) }.andExpect {
            status { isOk() }
            jsonPath("$.length()") { value(305) }
        }
    }

    @Test
    fun `the library filters by players, author, text and principle`() {
        createdId("""{"name":"Rondo","part":"INITIAL","players":6,"objectives":"posse"}""")
        createdId("""{"name":"Jogo 5x5","part":"MAIN","players":10,"description":"Jogo condicionado"}""")
        mvc.get("/api/v1/coach/exercises?players=6") { with(coachJwt) }
            .andExpect { jsonPath("$[0].name") { value("Rondo") } }
        mvc.get("/api/v1/coach/exercises?q=condicionado") { with(coachJwt) }
            .andExpect { jsonPath("$[0].name") { value("Jogo 5x5") } }
        mvc.get("/api/v1/coach/exercises?authorId=${other.id}") { with(coachJwt) }
            .andExpect { jsonPath("$.length()") { value(0) } }
    }

    @Test
    fun `the number of players can be a range, found by any number inside it`() {
        createdId("""{"name":"Rondo","part":"MAIN","players":8,"playersMax":10}""")
        mvc.get("/api/v1/coach/exercises?players=9") { with(coachJwt) }.andExpect {
            jsonPath("$[0].players") { value(8) }
            jsonPath("$[0].playersMax") { value(10) }
        }
        mvc.get("/api/v1/coach/exercises?players=11") { with(coachJwt) }
            .andExpect { jsonPath("$.length()") { value(0) } }
        create("""{"name":"x","part":"MAIN","playersMax":10}""").andExpect { status { isBadRequest() } }
        create("""{"name":"x","part":"MAIN","players":8,"playersMax":7}""").andExpect { status { isBadRequest() } }
        create("""{"name":"x","part":"MAIN","players":8,"playersMax":41}""").andExpect { status { isBadRequest() } }
    }

    @Test
    fun `what the coach points out is kept with the exercise`() {
        val id = createdId("""{"name":"Rondo","part":"MAIN","feedback":" Orientar o corpo "}""")
        mvc.get("/api/v1/coach/exercises/$id") { with(coachJwt) }
            .andExpect { jsonPath("$.feedback") { value("Orientar o corpo") } }
    }

    @Test
    fun `an exercise lists the material it needs, from the club's list`() {
        val materials = """[{"item":"CONES","quantity":5},{"item":"COLETES","quantity":4}]"""
        val id = createdId("""{"name":"Rondo","part":"MAIN","materials":$materials}""")
        mvc.get("/api/v1/coach/exercises/$id") { with(coachJwt) }.andExpect {
            jsonPath("$.materials.length()") { value(2) }
            jsonPath("$.materials[0].item") { value("CONES") }
            jsonPath("$.materials[1].quantity") { value(4) }
        }
        fun needing(listed: String) = create("""{"name":"X","part":"MAIN","materials":$listed}""")
        needing("""[{"item":"CONES","quantity":0}]""").andExpect { status { isBadRequest() } }
        needing("""[{"item":"CONES","quantity":100}]""").andExpect { status { isBadRequest() } }
        needing("""[{"item":"CONES","quantity":2},{"item":"CONES","quantity":3}]""")
            .andExpect { status { isBadRequest() } }
        needing("""[{"item":"TRAMPOLIM","quantity":1}]""").andExpect { status { isBadRequest() } }
    }

    @Test
    fun `overwriting adds a version and an identical save does not`() {
        val id = createdId("""{"name":"Rondo","part":"INITIAL","players":6}""")
        overwrite(id, """{"name":"Rondo","part":"INITIAL","players":6}""").andExpect {
            jsonPath("$.currentVersion") { value(1) }
        }
        overwrite(id, """{"name":"Rondo 5x2","part":"INITIAL","players":7}""").andExpect {
            status { isOk() }
            jsonPath("$.currentVersion") { value(2) }
        }
    }

    @Test
    fun `an exercise says what it trains, and versions keep it`() {
        val body = """{"name":"Cobertura em 3x2","part":"MAIN","players":7,
            "details":{"fpfCategory":"DEFESA","moment":"ORGANIZACAO_DEFENSIVA","principles":["CONTENCAO"],
            "fundamentos":["DE_CORTAR_LINHAS"],"actions":["CD_DOBRAS"],"numericalRelation":" GR+3x2+GR ",
            "lengthMeters":20,"widthMeters":15,"taskType":"GAME_BASED","controlChaos":3,"contact":true}}"""
        val id = createdId(body)
        mvc.get("/api/v1/coach/exercises/$id") { with(coachJwt) }.andExpect {
            jsonPath("$.details.moment") { value("ORGANIZACAO_DEFENSIVA") }
            jsonPath("$.details.numericalRelation") { value("GR+3x2+GR") }
            jsonPath("$.details.lengthMeters") { value(20) }
        }
        mvc.get("/api/v1/coach/exercises?principle=CONTENCAO") { with(coachJwt) }.andExpect {
            jsonPath("$.length()") { value(1) }
            jsonPath("$[0].classified") { value(true) }
            jsonPath("$[0].principles[0]") { value("CONTENCAO") }
        }
        mvc.get("/api/v1/coach/exercises?principle=PROGRESSAO") { with(coachJwt) }
            .andExpect { jsonPath("$.length()") { value(0) } }
    }

    @Test
    fun `each sport has its own library, and a volleyball exercise keeps none of the futsal referencial`() {
        createdId("""{"name":"Rondo","part":"MAIN"}""")
        val body = """{"name":"Rececao em W","part":"MAIN","players":6,"sport":"Voleibol",
            "details":{"fpfCategory":"DEFESA","moment":"ORGANIZACAO_DEFENSIVA","principles":["CONTENCAO"],
            "fundamentos":[],"actions":[],"numericalRelation":"3x3","taskType":"GAME_BASED","controlChaos":2}}"""
        val id = createdId(body)
        mvc.get("/api/v1/coach/exercises/$id") { with(coachJwt) }.andExpect {
            jsonPath("$.sport") { value("Voleibol") }
            jsonPath("$.details.moment") { doesNotExist() }
            jsonPath("$.details.principles.length()") { value(0) }
            jsonPath("$.details.numericalRelation") { doesNotExist() }
            jsonPath("$.details.taskType") { value("GAME_BASED") }
        }
        mvc.get("/api/v1/coach/exercises?sport=Voleibol") { with(coachJwt) }.andExpect {
            jsonPath("$.length()") { value(1) }
            jsonPath("$[0].name") { value("Rececao em W") }
        }
        mvc.get("/api/v1/coach/exercises?sport=Futsal") { with(coachJwt) }.andExpect {
            jsonPath("$.length()") { value(1) }
            jsonPath("$[0].sport") { value("Futsal") }
        }
    }

    @Test
    fun `a goalkeeper's exercise trains only goalkeeper ações, and the library filters by it`() {
        val tags = """"principles":["CONTENCAO"],"fundamentos":[],"actions":["GR_DEFESAS","CD_DOBRAS"]"""
        val keeper = createdId("""{"name":"Defesas baixas","part":"MAIN","details":{"goalkeeper":true,$tags}}""")
        val field = createdId("""{"name":"Dobras","part":"MAIN","details":{$tags}}""")
        mvc.get("/api/v1/coach/exercises/$keeper") { with(coachJwt) }.andExpect {
            jsonPath("$.details.goalkeeper") { value(true) }
            jsonPath("$.details.principles.length()") { value(0) }
            jsonPath("$.details.actions.length()") { value(1) }
            jsonPath("$.details.actions[0]") { value("GR_DEFESAS") }
        }
        mvc.get("/api/v1/coach/exercises/$field") { with(coachJwt) }.andExpect {
            jsonPath("$.details.goalkeeper") { value(false) }
            jsonPath("$.details.principles[0]") { value("CONTENCAO") }
            jsonPath("$.details.actions.length()") { value(1) }
            jsonPath("$.details.actions[0]") { value("CD_DOBRAS") }
        }
        mvc.get("/api/v1/coach/exercises?goalkeeper=true") { with(coachJwt) }.andExpect {
            jsonPath("$.length()") { value(1) }
            jsonPath("$[0].name") { value("Defesas baixas") }
            jsonPath("$[0].goalkeeper") { value(true) }
            jsonPath("$[0].classified") { value(true) }
        }
        mvc.get("/api/v1/coach/exercises?goalkeeper=false") { with(coachJwt) }.andExpect {
            jsonPath("$.length()") { value(1) }
            jsonPath("$[0].name") { value("Dobras") }
        }
        val volleyTags = """"goalkeeper":true,"principles":[],"fundamentos":[],"actions":[]"""
        val volley = createdId("""{"name":"Manchete","part":"MAIN","sport":"Voleibol","details":{$volleyTags}}""")
        mvc.get("/api/v1/coach/exercises/$volley") { with(coachJwt) }
            .andExpect { jsonPath("$.details.goalkeeper") { value(false) } }
    }

    @Test
    fun `a sport whose teams do not plan has no library`() {
        create("""{"name":"Abertura","part":"MAIN","sport":"Xadrez"}""").andExpect { status { isBadRequest() } }
    }

    @Test
    fun `an exercise with no tags stays usable, unclassified`() {
        createdId("""{"name":"Antigo","part":"MAIN"}""")
        mvc.get("/api/v1/coach/exercises") { with(coachJwt) }.andExpect {
            jsonPath("$[0].classified") { value(false) }
            jsonPath("$[0].principles.length()") { value(0) }
        }
    }

    @Test
    fun `tags must exist in the Referencial, and any number of principles is taken`() {
        fun tagged(details: String) = create("""{"name":"X","part":"MAIN","details":$details}""")
        tagged("""{"principles":["NOPE"]}""").andExpect { status { isBadRequest() } }
        tagged("""{"moment":"NOPE"}""").andExpect { status { isBadRequest() } }
        tagged("""{"fundamentos":["NOPE"]}""").andExpect { status { isBadRequest() } }
        val three = """"principles":["CONTENCAO","PROGRESSAO","COBERTURA_OFENSIVA"],"fundamentos":[],"actions":[]"""
        tagged("{$three}").andExpect { status { isCreated() } }
        tagged("""{"controlChaos":6}""").andExpect { status { isBadRequest() } }
    }

    @Test
    fun `an exercise saved before tags opens as unclassified`() {
        val id = createdId("""{"name":"Rondo","part":"INITIAL"}""")
        jdbc.update("UPDATE exercises SET details = '{}'")
        mvc.get("/api/v1/coach/exercises/$id") { with(coachJwt) }.andExpect {
            status { isOk() }
            jsonPath("$.details.principles.length()") { value(0) }
        }
    }

    @Test
    fun `a duration can be under a minute`() {
        create("""{"name":"Sprint","part":"MAIN","durationSeconds":30,"repetitions":4}""").andExpect {
            status { isCreated() }
            jsonPath("$.durationSeconds") { value(30) }
        }
    }

    @Test
    fun `invalid exercises are refused`() {
        create("""{"part":"MAIN"}""").andExpect { status { isBadRequest() } }
        create("""{"name":"x","part":"MAIN","description":"  "}""").andExpect { status { isBadRequest() } }
        create("""{"name":"x","part":"WARMUP"}""").andExpect { status { isBadRequest() } }
        create("""{"name":"x","part":"MAIN","durationSeconds":20000}""").andExpect { status { isBadRequest() } }
        create("""{"name":"x","part":"MAIN","repetitions":0}""").andExpect { status { isBadRequest() } }
        create("""{"name":"x","part":"MAIN","diagramDocumentId":"${UUID.randomUUID()}"}""")
            .andExpect { status { isBadRequest() } }
    }

    @Test
    fun `only a confirmed diagram can be attached, and a new upload keeps the old one`() {
        val pending = diagram(me.id!!, DocumentStatus.PENDING)
        create("""{"name":"x","part":"MAIN","diagramDocumentId":"${pending.id}"}""")
            .andExpect { status { isBadRequest() } }

        val first = diagram(me.id!!)
        val id = createdId("""{"name":"x","part":"MAIN","diagramDocumentId":"${first.id}"}""")
        mvc.post("/api/v1/coach/exercises/diagrams/upload-url") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"fileName":"b.png","contentType":"image/png","fileSize":1000}"""
        }.andExpect { status { isOk() } }
        mvc.get("/api/v1/coach/exercises/$id") { with(coachJwt) }
            .andExpect { jsonPath("$.diagramDocumentId") { value(first.id.toString()) } }
        assertEquals(3, documentRepository.findByEntityTypeAndEntityId(EntityType.EXERCISE, me.id!!).size)
    }

    @Test
    fun `an exercise keeps the drawing its picture was made from, material included`() {
        val picture = diagram(me.id!!)
        fun drawn(items: String) = """{"name":"x","part":"MAIN","diagramDocumentId":"${picture.id}",
            "drawing":{"view":"FULL","items":[$items]}}"""
        val id = createdId(
            drawn(
                """{"kind":"OBJECT","x":10,"y":5,"material":"BANCO","angle":90,"label":"dropped"},
                    {"kind":"BALL","x":2,"y":3}""",
            ),
        )
        mvc.get("/api/v1/coach/exercises/$id") { with(coachJwt) }.andExpect {
            jsonPath("$.drawing.items.length()") { value(2) }
            jsonPath("$.drawing.items[0].material") { value("BANCO") }
            jsonPath("$.drawing.items[0].label") { doesNotExist() }
        }
        create(drawn("""{"kind":"OBJECT","x":10,"y":5,"material":"COLETES"}""")).andExpect { status { isBadRequest() } }
        create(drawn("""{"kind":"OBJECT","x":10,"y":5}""")).andExpect { status { isBadRequest() } }
    }

    @Test
    fun `an exercise can have more teams, each with a name`() {
        val picture = diagram(me.id!!)
        fun drawn(names: String) = """{"name":"x","part":"MAIN","diagramDocumentId":"${picture.id}",
            "drawing":{"view":"FULL","teamNames":{$names},"items":[
            {"kind":"PLAYER","x":10,"y":5,"side":"OURS","label":"FX"},
            {"kind":"PLAYER","x":20,"y":5,"side":"PINK","label":"J"}]}}"""
        val id = createdId(drawn(""""PINK":" Joker ","OURS":" ","BLUE":"Not playing""""))
        mvc.get("/api/v1/coach/exercises/$id") { with(coachJwt) }.andExpect {
            jsonPath("$.drawing.items[1].side") { value("PINK") }
            jsonPath("$.drawing.teamNames.length()") { value(1) }
            jsonPath("$.drawing.teamNames.PINK") { value("Joker") }
        }
        create(drawn(""""PINK":"${"a".repeat(21)}"""")).andExpect { status { isBadRequest() } }
    }

    @Test
    fun `diagram uploads must be images and only the uploader confirms`() {
        mvc.post("/api/v1/coach/exercises/diagrams/upload-url") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"fileName":"b.pdf","contentType":"application/pdf","fileSize":1000}"""
        }.andExpect { status { isBadRequest() } }

        val foreign = diagram(other.id!!, DocumentStatus.PENDING)
        mvc.post("/api/v1/coach/exercises/diagrams/${foreign.id}/confirm") { with(coachJwt) }
            .andExpect { status { isForbidden() } }
    }

    private fun ofIds(path: String, vararg ids: Any): ResultActionsDsl = mvc.post("/api/v1/coach/exercises/$path") {
        with(coachJwt)
        contentType = MediaType.APPLICATION_JSON
        content = ids.joinToString(",", """{"ids":[""", "]}") { "\"$it\"" }
    }

    private fun theirs(name: String): Exercise =
        exerciseRepository.save(Exercise(name, UtPart.MAIN, createdBy = other.id, updatedBy = other.id))

    @Test
    fun `any coach deletes an exercise, one or several at once`() {
        val mine = createdId("""{"name":"Meu","part":"MAIN"}""")
        mvc.delete("/api/v1/coach/exercises/${theirs("Deles").id}") { with(coachJwt) }
            .andExpect { status { isNoContent() } }
        val another = theirs("Outro")
        theirs("Fica")
        ofIds("delete", mine, another.id!!, UUID.randomUUID()).andExpect { status { isNoContent() } }
        assertEquals(listOf("Fica"), exerciseRepository.findAll().map { it.name })
        ofIds("delete").andExpect { status { isBadRequest() } }
    }

    @Test
    fun `several exercises are read in full, in the order asked`() {
        val first = createdId("""{"name":"Primeiro","part":"MAIN","space":"20x20"}""")
        val second = theirs("Segundo")
        ofIds("details", second.id!!, UUID.randomUUID(), first).andExpect {
            status { isOk() }
            jsonPath("$.length()") { value(2) }
            jsonPath("$[0].authorName") { value("Library Other") }
            jsonPath("$[1].space") { value("20x20") }
        }
    }

    @Test
    fun `anonymous callers are refused`() {
        mvc.get("/api/v1/coach/exercises").andExpect { status { isUnauthorized() } }
    }
}
