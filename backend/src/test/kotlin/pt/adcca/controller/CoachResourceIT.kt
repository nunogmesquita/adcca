package pt.adcca.controller

import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.mockito.kotlin.doNothing
import org.mockito.kotlin.whenever
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.security.core.authority.SimpleGrantedAuthority
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt
import org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean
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
import pt.adcca.model.CoachResource
import pt.adcca.model.Document
import pt.adcca.model.enums.CoachResourceCategory
import pt.adcca.model.enums.CoachResourceKind
import pt.adcca.model.enums.DocumentStatus
import pt.adcca.model.enums.DocumentType
import pt.adcca.model.enums.EntityType
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.CoachResourceRepository
import pt.adcca.repository.DocumentRepository
import pt.adcca.service.StorageService

/** Documentação over HTTP: who adds, who removes, links and PDFs. */
class CoachResourceIT : IntegrationTestBase() {

    @Autowired private lateinit var context: WebApplicationContext
    @Autowired private lateinit var coachRepository: CoachRepository
    @Autowired private lateinit var documentRepository: DocumentRepository
    @Autowired private lateinit var resourceRepository: CoachResourceRepository
    @MockitoSpyBean private lateinit var storageService: StorageService

    private lateinit var mvc: MockMvc
    private lateinit var me: Coach
    private lateinit var other: Coach

    private val link = """{"title":"Manual","category":"GOALKEEPER","kind":"LINK","url":"https://fifa.example/gr.pdf"}"""

    // Without Cognito every request is the one coach holding a sub: "me" below.
    private val coachJwt = jwt().authorities(SimpleGrantedAuthority("ROLE_COACH"))
    private val adminJwt = jwt().authorities(SimpleGrantedAuthority("ROLE_ADMIN"))

    @BeforeEach
    fun seed() {
        mvc = MockMvcBuilders.webAppContextSetup(context).apply<DefaultMockMvcBuilder>(springSecurity()).build()
        coachRepository.findAll().forEach {
            it.cognitoSub = null
            coachRepository.save(it)
        }
        me = coachRepository.save(Coach(name = "Marta Lopes").apply { cognitoSub = "resource-sub" })
        other = coachRepository.save(Coach(name = "Rui Silva"))
    }

    private fun create(body: String): ResultActionsDsl =
        mvc.post("/api/v1/coach/resources") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = body
        }

    private fun createdId(body: String): String =
        create(body).andExpect { status { isCreated() } }.andReturn().response.contentAsString.let {
            Regex("\"id\":\"([^\"]+)\"").find(it)!!.groupValues[1]
        }

    private fun theirs(): CoachResource = resourceRepository.save(
        CoachResource(
            title = "Jogos reduzidos",
            category = CoachResourceCategory.TRAINING,
            kind = CoachResourceKind.LINK,
            url = "https://rui.example",
            authorId = other.id,
        ),
    )

    private fun pdf(owner: UUID, status: DocumentStatus = DocumentStatus.ACTIVE): Document =
        documentRepository.save(
            Document(
                entityType = EntityType.COACH_RESOURCE,
                entityId = owner,
                docType = DocumentType.COACH_RESOURCE,
                fileName = "manual.pdf",
                contentType = "application/pdf",
                s3Key = "documents/COACH_RESOURCE/$owner/COACH_RESOURCE/${UUID.randomUUID()}.pdf",
                status = status,
            ),
        )

    private fun pdfBody(documentId: UUID?) =
        """{"title":"Protocolo","category":"HEALTH","kind":"PDF","documentId":${documentId?.let { "\"$it\"" }}}"""

    @Test
    fun `a coach adds a link and reads it back with its author`() {
        create(
            """{"title":"  Saídas de pressão  ","category":"TRAINING","kind":"VIDEO",
                "source":"Clube","url":"https://youtu.be/abc"}""",
        ).andExpect {
            status { isCreated() }
            jsonPath("$.title") { value("Saídas de pressão") }
            jsonPath("$.authorName") { value("Marta Lopes") }
            jsonPath("$.canManage") { value(true) }
        }

        mvc.get("/api/v1/coach/resources") { with(coachJwt) }.andExpect {
            status { isOk() }
            jsonPath("$[0].kind") { value("VIDEO") }
            jsonPath("$[0].category") { value("TRAINING") }
            jsonPath("$[0].url") { value("https://youtu.be/abc") }
            jsonPath("$[0].source") { value("Clube") }
        }
    }

    @Test
    fun `documentation that fits no other category goes under Outros`() {
        create(link.replace("GOALKEEPER", "OTHER")).andExpect {
            status { isCreated() }
            jsonPath("$.category") { value("OTHER") }
        }
    }

    @Test
    fun `a link must be https`() {
        create(link.replace("https://fifa.example/gr.pdf", "javascript:alert(1)"))
            .andExpect { status { isBadRequest() } }
        create("""{"title":"Sem ligação","category":"TRAINING","kind":"LINK"}""")
            .andExpect { status { isBadRequest() } }
        assertEquals(0, resourceRepository.count())
    }

    @Test
    fun `a title and a known category are required`() {
        create(link.replace("Manual", " ")).andExpect { status { isBadRequest() } }
        create(link.replace("GOALKEEPER", "TATICA")).andExpect { status { isBadRequest() } }
    }

    @Test
    fun `a PDF must be the coach's own confirmed upload, used once`() {
        create(pdfBody(null)).andExpect { status { isBadRequest() } }
        create(pdfBody(pdf(me.id!!, DocumentStatus.PENDING).id)).andExpect { status { isBadRequest() } }
        create(pdfBody(pdf(other.id!!).id)).andExpect { status { isBadRequest() } }

        val mine = pdf(me.id!!).id
        create(pdfBody(mine)).andExpect {
            status { isCreated() }
            jsonPath("$.kind") { value("PDF") }
        }
        create(pdfBody(mine)).andExpect { status { isBadRequest() } }
    }

    @Test
    fun `a coach can hold several PDFs`() {
        create(pdfBody(pdf(me.id!!).id)).andExpect { status { isCreated() } }
        create(pdfBody(pdf(me.id!!).id)).andExpect { status { isCreated() } }
        assertEquals(2, resourceRepository.count())
    }

    @Test
    fun `any coach can remove what another coach added`() {
        val id = theirs().id
        mvc.get("/api/v1/coach/resources") { with(coachJwt) }.andExpect {
            jsonPath("$[0].authorName") { value("Rui Silva") }
            jsonPath("$[0].canManage") { value(true) }
        }
        mvc.delete("/api/v1/coach/resources/$id") { with(coachJwt) }.andExpect { status { isNoContent() } }
        assertEquals(0, resourceRepository.count())
    }

    private fun update(id: Any?, body: String): ResultActionsDsl =
        mvc.put("/api/v1/coach/resources/$id") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = body
        }

    @Test
    fun `any coach edits what another coach added and the author stays`() {
        val id = theirs().id
        update(id, link).andExpect {
            status { isOk() }
            jsonPath("$.title") { value("Manual") }
            jsonPath("$.category") { value("GOALKEEPER") }
            jsonPath("$.authorName") { value("Rui Silva") }
        }
        assertEquals("https://fifa.example/gr.pdf", resourceRepository.findById(id!!).get().url)
    }

    @Test
    fun `an edited link must still be https`() {
        val id = theirs().id
        update(id, link.replace("https", "http")).andExpect { status { isBadRequest() } }
    }

    @Test
    fun `editing a PDF without a new file keeps its file`() {
        val document = pdf(me.id!!)
        val id = createdId(pdfBody(document.id))
        update(id, pdfBody(null).replace("Protocolo", "Protocolo 2")).andExpect {
            status { isOk() }
            jsonPath("$.title") { value("Protocolo 2") }
        }
        assertEquals(document.id, resourceRepository.findById(UUID.fromString(id)).get().documentId)
        assertTrue(documentRepository.existsById(document.id!!))
    }

    @Test
    fun `replacing the PDF removes the old file`() {
        val old = pdf(me.id!!)
        val id = createdId(pdfBody(old.id))
        val replacement = pdf(me.id!!)
        doNothing().whenever(storageService).deleteObject(old.s3Key)

        update(id, pdfBody(replacement.id)).andExpect { status { isOk() } }

        assertEquals(replacement.id, resourceRepository.findById(UUID.fromString(id)).get().documentId)
        assertFalse(documentRepository.existsById(old.id!!))
    }

    @Test
    fun `turning a PDF into a link removes its file`() {
        val old = pdf(me.id!!)
        val id = createdId(pdfBody(old.id))
        doNothing().whenever(storageService).deleteObject(old.s3Key)

        update(id, link).andExpect { status { isOk() } }

        assertFalse(documentRepository.existsById(old.id!!))
        assertNull(resourceRepository.findById(UUID.fromString(id)).get().documentId)
    }

    @Test
    fun `a PDF entry needs a file`() {
        val id = theirs().id
        update(id, pdfBody(null)).andExpect { status { isBadRequest() } }
    }

    @Test
    fun `editing something that is gone is not found`() {
        update(UUID.randomUUID(), link).andExpect { status { isNotFound() } }
    }

    @Test
    fun `the author removes their own`() {
        val id = createdId(link)
        mvc.delete("/api/v1/coach/resources/$id") { with(coachJwt) }.andExpect { status { isNoContent() } }
        assertEquals(0, resourceRepository.count())
    }

    @Test
    fun `an admin removes anything`() {
        val id = theirs().id
        mvc.get("/api/v1/coach/resources") { with(adminJwt) }.andExpect {
            jsonPath("$[0].canManage") { value(true) }
        }
        mvc.delete("/api/v1/coach/resources/$id") { with(adminJwt) }.andExpect { status { isNoContent() } }
        assertEquals(0, resourceRepository.count())
    }

    @Test
    fun `removing a PDF removes its document`() {
        val document = pdf(me.id!!)
        val id = createdId(pdfBody(document.id))
        doNothing().whenever(storageService).deleteObject(document.s3Key)

        mvc.delete("/api/v1/coach/resources/$id") { with(coachJwt) }.andExpect { status { isNoContent() } }

        assertFalse(documentRepository.existsById(document.id!!))
    }

    @Test
    fun `the upload takes PDFs only and is confirmed by whoever made it`() {
        mvc.post("/api/v1/coach/resources/files/upload-url") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"fileName":"a.png","contentType":"image/png","fileSize":10}"""
        }.andExpect { status { isBadRequest() } }

        mvc.post("/api/v1/coach/resources/files/upload-url") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"fileName":"a.pdf","contentType":"application/pdf","fileSize":10}"""
        }.andExpect {
            status { isOk() }
            jsonPath("$.documentId") { exists() }
        }

        mvc.post("/api/v1/coach/resources/files/${pdf(other.id!!).id}/confirm") { with(coachJwt) }
            .andExpect { status { isForbidden() } }
    }

    @Test
    fun `families cannot reach it`() {
        mvc.get("/api/v1/coach/resources") {
            with(jwt().authorities(SimpleGrantedAuthority("ROLE_PARENT")))
        }.andExpect { status { isForbidden() } }
    }
}
