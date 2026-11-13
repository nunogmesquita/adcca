package pt.adcca.controller

import com.fasterxml.jackson.databind.ObjectMapper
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

class LetterControllerIT : IntegrationTestBase() {

    @Autowired
    private lateinit var mockMvc: MockMvc

    @Autowired
    private lateinit var objectMapper: ObjectMapper

    @Autowired
    private lateinit var context: WebApplicationContext

    private fun json(value: Any) = objectMapper.writeValueAsString(value)

    private fun idOf(body: String) = objectMapper.readTree(body)["id"].asText()

    private fun createTemplate(): String = idOf(
        mockMvc.post("/api/v1/admin/letter-templates") {
            contentType = MediaType.APPLICATION_JSON
            content = json(
                mapOf(
                    "name" to "Pedido de instalações",
                    "content" to mapOf(
                        "subject" to "Pedido para {{modalidade}}",
                        "recipient" to "Câmara Municipal\nDesporto",
                        "bodyHtml" to "<p>Torneio de {{modalidade}}.</p>",
                    ),
                ),
            )
        }.andReturn().response.contentAsString,
    )

    private fun createLetter(templateId: String? = null): String = idOf(
        mockMvc.post("/api/v1/admin/letters") {
            contentType = MediaType.APPLICATION_JSON
            content = json(mapOf("templateId" to templateId))
        }.andReturn().response.contentAsString,
    )

    private fun update(id: String, subject: String) = mockMvc.put("/api/v1/admin/letters/$id") {
        contentType = MediaType.APPLICATION_JSON
        content = json(
            mapOf(
                "date" to "2026-11-12",
                "content" to mapOf("subject" to subject, "bodyHtml" to "<p>{{modalidade}}</p>"),
                "fieldValues" to mapOf("modalidade" to "Futsal", "unknown" to "x"),
            ),
        )
    }

    @Test
    fun `creates a draft from a template with a copy of its content`() {
        val templateId = createTemplate()

        mockMvc.post("/api/v1/admin/letters") {
            contentType = MediaType.APPLICATION_JSON
            content = json(mapOf("templateId" to templateId))
        }.andExpect {
            status { isCreated() }
            jsonPath("$.status") { value("DRAFT") }
            jsonPath("$.templateName") { value("Pedido de instalações") }
            jsonPath("$.content.subject") { value("Pedido para {{modalidade}}") }
            jsonPath("$.content.fields[0].key") { value("modalidade") }
        }
    }

    @Test
    fun `reads a draft made from a template, with the template's name`() {
        val id = createLetter(createTemplate())

        mockMvc.get("/api/v1/admin/letters/$id").andExpect {
            status { isOk() }
            jsonPath("$.templateName") { value("Pedido de instalações") }
        }
        mockMvc.post("/api/v1/admin/letters/$id/duplicate").andExpect {
            status { isCreated() }
            jsonPath("$.templateName") { value("Pedido de instalações") }
        }
    }

    @Test
    fun `saves a draft, keeping only values of known blanks, and lists it filled in`() {
        val id = createLetter()

        update(id, "Torneio de {{modalidade}}").andExpect {
            status { isOk() }
            jsonPath("$.fieldValues.modalidade") { value("Futsal") }
            jsonPath("$.fieldValues.unknown") { doesNotExist() }
        }
        mockMvc.get("/api/v1/admin/letters").andExpect {
            status { isOk() }
            jsonPath("$[?(@.id == '$id')].subject") { value("Torneio de Futsal") }
        }
    }

    @Test
    fun `an issued letter is locked, can be duplicated as a draft and deleted`() {
        val id = createLetter()
        update(id, "Assunto")

        mockMvc.post("/api/v1/admin/letters/$id/issue").andExpect {
            status { isOk() }
            jsonPath("$.status") { value("ISSUED") }
            jsonPath("$.issuedAt") { exists() }
        }
        update(id, "Outro").andExpect { status { isConflict() } }
        mockMvc.post("/api/v1/admin/letters/$id/issue").andExpect { status { isConflict() } }

        mockMvc.post("/api/v1/admin/letters/$id/duplicate").andExpect {
            status { isCreated() }
            jsonPath("$.status") { value("DRAFT") }
            jsonPath("$.content.subject") { value("Assunto") }
            jsonPath("$.fieldValues.modalidade") { value("Futsal") }
        }
        mockMvc.delete("/api/v1/admin/letters/$id").andExpect { status { isNoContent() } }
        mockMvc.get("/api/v1/admin/letters/$id").andExpect { status { isNotFound() } }
    }

    @Test
    fun `downloads the PDF named after the subject`() {
        val id = createLetter()
        update(id, "Pedido de cedência")

        mockMvc.get("/api/v1/admin/letters/$id/pdf").andExpect {
            status { isOk() }
            content { contentType(MediaType.APPLICATION_PDF) }
            header { string("Content-Disposition", org.hamcrest.Matchers.containsString("pedido-de-cedencia-2026-11-12.pdf")) }
        }
    }

    @Test
    fun `previews an unsaved draft`() {
        mockMvc.post("/api/v1/admin/letters/preview") {
            contentType = MediaType.APPLICATION_JSON
            content = json(mapOf("date" to "2026-11-12", "content" to mapOf("bodyHtml" to "<p>Olá</p>")))
        }.andExpect {
            status { isOk() }
            content { contentType(MediaType.APPLICATION_PDF) }
        }
    }

    @Test
    fun `coaches cannot use ofícios`() {
        val mvc = MockMvcBuilders.webAppContextSetup(context).apply<DefaultMockMvcBuilder>(springSecurity()).build()

        mvc.get("/api/v1/admin/letters") {
            with(jwt().authorities(SimpleGrantedAuthority("ROLE_COACH")))
        }.andExpect { status { isForbidden() } }
    }
}
