package pt.adcca.controller

import com.fasterxml.jackson.databind.ObjectMapper
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import pt.adcca.IntegrationTestBase

class ClientErrorControllerIT : IntegrationTestBase() {

    @Autowired
    private lateinit var mockMvc: MockMvc

    @Autowired
    private lateinit var objectMapper: ObjectMapper

    private fun post(body: Map<String, Any?>) = mockMvc.post("/api/v1/client-errors") {
        contentType = MediaType.APPLICATION_JSON
        content = objectMapper.writeValueAsString(body)
    }

    @Test
    fun `accepts a report from an anonymous visitor`() {
        post(
            mapOf(
                "message" to "TypeError: x is undefined",
                "stack" to "at render (app.js:1:1)",
                "path" to "/inscricoes",
                "source" to "boundary",
            ),
        ).andExpect { status { isNoContent() } }
    }

    @Test
    fun `accepts a report with only a message`() {
        post(mapOf("message" to "boom")).andExpect { status { isNoContent() } }
    }

    @Test
    fun `rejects a blank message`() {
        post(mapOf("message" to "  ")).andExpect { status { isBadRequest() } }
    }

    @Test
    fun `rejects an unknown source`() {
        post(mapOf("message" to "boom", "source" to "extension")).andExpect { status { isBadRequest() } }
    }

    @Test
    fun `rejects an oversized stack`() {
        post(mapOf("message" to "boom", "stack" to "x".repeat(4_001))).andExpect { status { isBadRequest() } }
    }

    @Test
    fun `is not readable, only writable`() {
        mockMvc.get("/api/v1/client-errors").andExpect { status { is4xxClientError() } }
    }
}
