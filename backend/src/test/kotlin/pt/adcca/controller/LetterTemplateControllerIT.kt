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

class LetterTemplateControllerIT : IntegrationTestBase() {

    @Autowired
    private lateinit var mockMvc: MockMvc

    @Autowired
    private lateinit var objectMapper: ObjectMapper

    @Autowired
    private lateinit var context: WebApplicationContext

    private fun body(name: String = "Pedido de instalações", bodyHtml: String) = objectMapper.writeValueAsString(
        mapOf(
            "name" to name,
            "content" to mapOf(
                "subject" to "Pedido de cedência",
                "bodyHtml" to bodyHtml,
                "fields" to listOf(mapOf("key" to "data_evento", "label" to "Data do evento", "type" to "DATE")),
            ),
        ),
    )

    @Test
    fun `creates a template, sanitising the body and detecting its blanks`() {
        mockMvc.post("/api/v1/admin/letter-templates") {
            contentType = MediaType.APPLICATION_JSON
            content = body(bodyHtml = "<p onclick=\"x()\">{{modalidade}} a {{data_evento}}</p><script>x()</script>")
        }.andExpect {
            status { isCreated() }
            jsonPath("$.content.bodyHtml") { value("<p>{{modalidade}} a {{data_evento}}</p>") }
            jsonPath("$.content.fields.length()") { value(2) }
            jsonPath("$.content.fields[0].key") { value("modalidade") }
            jsonPath("$.content.fields[0].type") { value("TEXT") }
            jsonPath("$.content.fields[1].label") { value("Data do evento") }
            jsonPath("$.content.fields[1].type") { value("DATE") }
        }
    }

    @Test
    fun `updates, lists and deletes a template`() {
        val created = mockMvc.post("/api/v1/admin/letter-templates") {
            contentType = MediaType.APPLICATION_JSON
            content = body(name = "Declaração", bodyHtml = "<p>Texto</p>")
        }.andReturn().response.contentAsString
        val id = objectMapper.readTree(created)["id"].asText()

        mockMvc.put("/api/v1/admin/letter-templates/$id") {
            contentType = MediaType.APPLICATION_JSON
            content = body(name = "Declaração de frequência", bodyHtml = "<p>Novo</p>")
        }.andExpect {
            status { isOk() }
            jsonPath("$.name") { value("Declaração de frequência") }
            jsonPath("$.content.fields.length()") { value(0) }
        }
        mockMvc.get("/api/v1/admin/letter-templates").andExpect {
            status { isOk() }
            jsonPath("$[?(@.id == '$id')]") { exists() }
        }
        mockMvc.delete("/api/v1/admin/letter-templates/$id").andExpect { status { isNoContent() } }
        mockMvc.get("/api/v1/admin/letter-templates/$id").andExpect { status { isNotFound() } }
    }

    @Test
    fun `requires a name`() {
        mockMvc.post("/api/v1/admin/letter-templates") {
            contentType = MediaType.APPLICATION_JSON
            content = body(name = " ", bodyHtml = "<p>x</p>")
        }.andExpect { status { isBadRequest() } }
    }

    @Test
    fun `coaches cannot read templates`() {
        val mvc = MockMvcBuilders.webAppContextSetup(context).apply<DefaultMockMvcBuilder>(springSecurity()).build()

        mvc.get("/api/v1/admin/letter-templates") {
            with(jwt().authorities(SimpleGrantedAuthority("ROLE_COACH")))
        }.andExpect { status { isForbidden() } }
    }
}
