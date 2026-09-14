package pt.adcca.controller

import com.fasterxml.jackson.databind.ObjectMapper
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.delete
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import org.springframework.test.web.servlet.put
import pt.adcca.IntegrationTestBase
import pt.adcca.model.Coach
import pt.adcca.repository.CoachRepository
import java.util.UUID

class CoachPaymentControllerIT : IntegrationTestBase() {

    @Autowired
    private lateinit var mockMvc: MockMvc

    @Autowired
    private lateinit var objectMapper: ObjectMapper

    @Autowired
    private lateinit var coachRepository: CoachRepository

    private lateinit var coach: Coach

    @BeforeEach
    fun setUp() {
        coach = coachRepository.save(Coach(name = "IT Coach ${System.nanoTime()}"))
    }

    private fun body(
        description: String = "Horas extra",
        amount: String = "50.00",
        date: String = "2026-02-10",
        isRecurring: Boolean = false,
        recurrenceEnd: String? = null,
    ): Map<String, Any?> = mapOf(
        "description" to description,
        "amount" to amount.toBigDecimal(),
        "date" to date,
        "isRecurring" to isRecurring,
        "recurrenceEnd" to recurrenceEnd,
    )

    private fun createViaApi(b: Map<String, Any?> = body()): String {
        val result = mockMvc.post("/api/v1/admin/coaches/${coach.id}/payments") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(b)
        }.andReturn()
        return objectMapper.readTree(result.response.contentAsString)["id"].asText()
    }

    @Test
    fun `POST creates an extra payment`() {
        mockMvc.post("/api/v1/admin/coaches/${coach.id}/payments") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(body())
        }.andExpect {
            status { isCreated() }
            jsonPath("$.description") { value("Horas extra") }
            jsonPath("$.amount") { value(50.00) }
            jsonPath("$.coachId") { value(coach.id.toString()) }
            jsonPath("$.kind") { value("EXTRA") }
        }
    }

    @Test
    fun `POST creates a recurring monthly fee`() {
        mockMvc.post("/api/v1/admin/coaches/${coach.id}/payments") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(
                body(description = "Honorários", amount = "300.00", date = "2026-01-01", isRecurring = true),
            )
        }.andExpect {
            status { isCreated() }
            jsonPath("$.isRecurring") { value(true) }
            jsonPath("$.kind") { value("REGULAR") }
        }
    }

    @Test
    fun `POST returns 404 for unknown coach`() {
        mockMvc.post("/api/v1/admin/coaches/${UUID.randomUUID()}/payments") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(body())
        }.andExpect { status { isNotFound() } }
    }

    @Test
    fun `POST returns 400 for invalid amount`() {
        mockMvc.post("/api/v1/admin/coaches/${coach.id}/payments") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(body(amount = "0.00"))
        }.andExpect { status { isBadRequest() } }
    }

    @Test
    fun `GET lists coach payments`() {
        createViaApi()
        createViaApi(body(description = "Segundo"))

        mockMvc.get("/api/v1/admin/coaches/${coach.id}/payments")
            .andExpect {
                status { isOk() }
                jsonPath("$.length()") { value(2) }
            }
    }

    @Test
    fun `PUT updates a payment`() {
        val id = createViaApi()

        mockMvc.put("/api/v1/admin/coaches/${coach.id}/payments/$id") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(
                mapOf("description" to "Meio mês", "amount" to "150.00".toBigDecimal(), "date" to "2026-03-01"),
            )
        }.andExpect {
            status { isOk() }
            jsonPath("$.description") { value("Meio mês") }
            jsonPath("$.amount") { value(150.00) }
        }
    }

    @Test
    fun `PUT returns 404 when payment not on this coach`() {
        val otherCoach = coachRepository.save(Coach(name = "Other ${System.nanoTime()}"))
        val id = createViaApi()

        mockMvc.put("/api/v1/admin/coaches/${otherCoach.id}/payments/$id") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(
                mapOf("description" to "x", "amount" to "10.00".toBigDecimal(), "date" to "2026-03-01"),
            )
        }.andExpect { status { isNotFound() } }
    }

    @Test
    fun `DELETE removes a payment`() {
        val id = createViaApi()

        mockMvc.delete("/api/v1/admin/coaches/${coach.id}/payments/$id")
            .andExpect { status { isNoContent() } }

        mockMvc.get("/api/v1/admin/coaches/${coach.id}/payments")
            .andExpect {
                status { isOk() }
                jsonPath("$.length()") { value(0) }
            }
    }

    @Test
    fun `DELETE returns 404 for unknown payment`() {
        mockMvc.delete("/api/v1/admin/coaches/${coach.id}/payments/${UUID.randomUUID()}")
            .andExpect { status { isNotFound() } }
    }
}
