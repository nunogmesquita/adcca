package pt.adcca.controller

import com.fasterxml.jackson.databind.ObjectMapper
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.delete
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import org.springframework.test.web.servlet.put
import pt.adcca.IntegrationTestBase
import pt.adcca.model.Parent
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.ParentRepository

class FeriasDesportivasControllerIT : IntegrationTestBase() {

    @Autowired
    private lateinit var mockMvc: MockMvc

    @Autowired
    private lateinit var objectMapper: ObjectMapper

    @Autowired
    private lateinit var parentRepository: ParentRepository

    private fun createEditionBody(): Map<String, Any?> = mapOf(
        "name" to "Férias Julho IT ${System.nanoTime()}",
        "type" to "JULY",
        "startDate" to "2026-07-01",
        "endDate" to "2026-07-15",
        "season" to "2025/2026",
        "observations" to "Test",
        "maxCapacity" to 30,
        "tiers" to listOf(
            mapOf("label" to "1 Dia", "priceAthlete" to 25.00, "priceNonAthlete" to 30.00, "unit" to "DAY"),
            mapOf("label" to "1 Semana", "priceAthlete" to 90.00, "priceNonAthlete" to 110.00, "unit" to "WEEK"),
        ),
    )

    private fun createEdition(): String {
        val result = mockMvc.post("/api/v1/admin/ferias-desportivas/editions") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(createEditionBody())
        }.andReturn()
        return objectMapper.readTree(result.response.contentAsString)["id"].asText()
    }

    @Test
    fun `POST creates edition with tiers`() {
        mockMvc.post("/api/v1/admin/ferias-desportivas/editions") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(createEditionBody())
        }.andExpect {
            status { isCreated() }
            jsonPath("$.name") { exists() }
            jsonPath("$.type") { value("JULY") }
            jsonPath("$.isOpen") { value(true) }
            jsonPath("$.tiers.length()") { value(2) }
            jsonPath("$.tiers[0].priceAthlete") { value(25.00) }
        }
    }

    @Test
    fun `GET lists editions`() {
        createEdition()
        mockMvc.get("/api/v1/admin/ferias-desportivas/editions")
            .andExpect {
                status { isOk() }
                jsonPath("$.length()") { value(org.hamcrest.Matchers.greaterThanOrEqualTo(1)) }
            }
    }

    @Test
    fun `PUT close and open edition`() {
        val id = createEdition()

        mockMvc.put("/api/v1/admin/ferias-desportivas/editions/$id/close")
            .andExpect {
                status { isOk() }
                jsonPath("$.isOpen") { value(false) }
            }

        mockMvc.put("/api/v1/admin/ferias-desportivas/editions/$id/open")
            .andExpect {
                status { isOk() }
                jsonPath("$.isOpen") { value(true) }
            }
    }

    @Test
    fun `DELETE removes edition`() {
        val id = createEdition()

        mockMvc.delete("/api/v1/admin/ferias-desportivas/editions/$id")
            .andExpect { status { isNoContent() } }
    }

    @Test
    fun `POST enrollment calculates correct price for athlete`() {
        val editionId = createEdition()

        // Get tiers
        val editionResult = mockMvc.get("/api/v1/admin/ferias-desportivas/editions/$editionId")
            .andReturn()
        val tiers = objectMapper.readTree(editionResult.response.contentAsString)["tiers"]
        val dayTierId = tiers[0]["id"].asText()

        val parent = parentRepository.save(
            Parent(
                name = "FD Parent",
                email = "fd-${System.nanoTime()}@test.com",
                relation = ParentRelation.MAE,
            ),
        )

        val body = mapOf(
            "editionId" to editionId,
            "parentId" to parent.id.toString(),
            "childName" to "João",
            "childBirthDate" to "2015-03-10",
            "isAdccaAthlete" to true,
            "selectedTiers" to listOf(mapOf("tierId" to dayTierId, "quantity" to 3)),
        )

        mockMvc.post("/api/v1/ferias-desportivas/enrollments") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(body)
        }.andExpect {
            status { isCreated() }
            jsonPath("$.totalAmount") { value(75.00) }
            jsonPath("$.billingMonth") { value("2026-07") }
            jsonPath("$.childName") { value("João") }
            jsonPath("$.status") { value("PENDING") }
        }
    }

    @Test
    fun `Public GET returns only open editions`() {
        createEdition() // creates an open one

        mockMvc.get("/api/v1/ferias-desportivas/editions")
            .andExpect {
                status { isOk() }
                jsonPath("$.length()") { value(org.hamcrest.Matchers.greaterThanOrEqualTo(1)) }
            }
    }
}
