package pt.adcca.controller

import com.fasterxml.jackson.databind.ObjectMapper
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import pt.adcca.IntegrationTestBase
import pt.adcca.model.Parent
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.ParentRepository

class ParentCreditControllerIT : IntegrationTestBase() {

    @Autowired
    private lateinit var mockMvc: MockMvc

    @Autowired
    private lateinit var objectMapper: ObjectMapper

    @Autowired
    private lateinit var parentRepository: ParentRepository

    private fun createParent(): Parent {
        return parentRepository.save(
            Parent(
                name = "Test Parent Credit",
                email = "credit-${System.nanoTime()}@test.com",
                relation = ParentRelation.PAI,
            ),
        )
    }

    @Test
    fun `POST adds credit to parent`() {
        val parent = createParent()
        val body = mapOf(
            "amount" to 20.00,
            "reason" to "Pagou a mais",
        )

        mockMvc.post("/api/v1/admin/parents/${parent.id}/credits") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(body)
        }.andExpect {
            status { isCreated() }
            jsonPath("$.amount") { value(20.00) }
            jsonPath("$.remaining") { value(20.00) }
            jsonPath("$.reason") { value("Pagou a mais") }
        }
    }

    @Test
    fun `POST returns 400 for zero amount`() {
        val parent = createParent()
        val body = mapOf(
            "amount" to 0,
            "reason" to "Invalid",
        )

        mockMvc.post("/api/v1/admin/parents/${parent.id}/credits") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(body)
        }.andExpect {
            status { isBadRequest() }
        }
    }

    @Test
    fun `GET returns balance and credit list`() {
        val parent = createParent()
        // Add two credits
        val body1 = mapOf("amount" to 10.00, "reason" to "Credit 1")
        val body2 = mapOf("amount" to 15.00, "reason" to "Credit 2")

        mockMvc.post("/api/v1/admin/parents/${parent.id}/credits") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(body1)
        }.andExpect { status { isCreated() } }

        mockMvc.post("/api/v1/admin/parents/${parent.id}/credits") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(body2)
        }.andExpect { status { isCreated() } }

        mockMvc.get("/api/v1/admin/parents/${parent.id}/credits")
            .andExpect {
                status { isOk() }
                jsonPath("$.availableBalance") { value(25.00) }
                jsonPath("$.credits.length()") { value(2) }
            }
    }
}
