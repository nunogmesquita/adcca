package pt.adcca.controller

import com.fasterxml.jackson.databind.ObjectMapper
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.post
import pt.adcca.IntegrationTestBase

class ContactControllerIT : IntegrationTestBase() {

    @Autowired
    private lateinit var mockMvc: MockMvc

    @Autowired
    private lateinit var objectMapper: ObjectMapper

    @Test
    fun `Should accept valid contact form`() {
        val body = mapOf(
            "name" to "João Silva",
            "email" to "joao@example.com",
            "phone" to "912345678",
            "message" to "Gostaria de saber mais informações.",
            "subject" to "Informações",
        )

        mockMvc.post("/api/v1/contact") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(body)
        }.andExpect {
            status { isOk() }
        }
    }

    @Test
    fun `Should accept contact form without optional fields`() {
        val body = mapOf(
            "name" to "Maria",
            "phone" to "919876543",
        )

        mockMvc.post("/api/v1/contact") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(body)
        }.andExpect {
            status { isOk() }
        }
    }

    @Test
    fun `Should return 400 when name is missing`() {
        val body = mapOf(
            "phone" to "912345678",
        )

        mockMvc.post("/api/v1/contact") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(body)
        }.andExpect {
            status { isBadRequest() }
        }
    }

    @Test
    fun `Should return 400 when phone is missing`() {
        val body = mapOf(
            "name" to "João",
        )

        mockMvc.post("/api/v1/contact") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(body)
        }.andExpect {
            status { isBadRequest() }
        }
    }

    @Test
    fun `Should return 400 when email is invalid`() {
        val body = mapOf(
            "name" to "João",
            "phone" to "912345678",
            "email" to "not-an-email",
        )

        mockMvc.post("/api/v1/contact") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(body)
        }.andExpect {
            status { isBadRequest() }
        }
    }
}
