package pt.adcca.controller

import com.fasterxml.jackson.databind.ObjectMapper
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.put
import pt.adcca.IntegrationTestBase
import pt.adcca.model.EmailTemplate
import pt.adcca.repository.EmailTemplateRepository

class EmailTemplateControllerIT : IntegrationTestBase() {

    @Autowired
    private lateinit var mockMvc: MockMvc

    @Autowired
    private lateinit var objectMapper: ObjectMapper

    @Autowired
    private lateinit var emailTemplateRepository: EmailTemplateRepository

    @Test
    fun `Should list email templates`() {
        emailTemplateRepository.save(
            EmailTemplate(
                templateKey = "test_template_${System.nanoTime()}",
                subject = "Test Subject",
                bodyHtml = "<p>Test body</p>",
            ),
        )

        mockMvc.get("/api/v1/admin/email-templates")
            .andExpect {
                status { isOk() }
                jsonPath("$") { isArray() }
                jsonPath("$[0].id") { exists() }
                jsonPath("$[0].templateKey") { exists() }
                jsonPath("$[0].subject") { exists() }
                jsonPath("$[0].bodyHtml") { exists() }
            }
    }

    @Test
    fun `Should update email template`() {
        val template = emailTemplateRepository.save(
            EmailTemplate(
                templateKey = "update_test_${System.nanoTime()}",
                subject = "Original Subject",
                bodyHtml = "<p>Original</p>",
            ),
        )

        val body = mapOf(
            "subject" to "Updated Subject",
            "bodyHtml" to "<p>Updated body</p>",
        )

        mockMvc.put("/api/v1/admin/email-templates/${template.id}") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(body)
        }.andExpect {
            status { isOk() }
            jsonPath("$.subject") { value("Updated Subject") }
            jsonPath("$.bodyHtml") { value("<p>Updated body</p>") }
            jsonPath("$.templateKey") { value(template.templateKey) }
        }
    }

    @Test
    fun `Should return 404 when updating non-existent template`() {
        val body = mapOf(
            "subject" to "Subject",
            "bodyHtml" to "<p>Body</p>",
        )

        mockMvc.put("/api/v1/admin/email-templates/00000000-0000-0000-0000-000000000000") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(body)
        }.andExpect {
            status { isNotFound() }
        }
    }

    @Test
    fun `Should return 400 when subject is blank`() {
        val template = emailTemplateRepository.save(
            EmailTemplate(
                templateKey = "validate_test_${System.nanoTime()}",
                subject = "Subject",
                bodyHtml = "<p>Body</p>",
            ),
        )

        val body = mapOf(
            "subject" to "",
            "bodyHtml" to "<p>Body</p>",
        )

        mockMvc.put("/api/v1/admin/email-templates/${template.id}") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(body)
        }.andExpect {
            status { isBadRequest() }
        }
    }
}
