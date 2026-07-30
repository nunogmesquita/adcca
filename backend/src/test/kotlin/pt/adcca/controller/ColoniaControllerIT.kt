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

class ColoniaControllerIT : IntegrationTestBase() {

    @Autowired
    private lateinit var mockMvc: MockMvc

    @Autowired
    private lateinit var objectMapper: ObjectMapper

    @Autowired
    private lateinit var parentRepository: ParentRepository

    private fun editionBody(): Map<String, Any?> = mapOf(
        "name" to "Colónias IT ${System.nanoTime()}",
        "startDate" to "2026-07-20",
        "endDate" to "2026-07-24",
        "season" to "2026/2027",
        "price" to 130.00,
        "maxCapacity" to 45,
        "observations" to "Test observations",
    )

    private fun createEdition(): String {
        val result = mockMvc.post("/api/v1/admin/colonias/editions") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(editionBody())
        }.andReturn()
        return objectMapper.readTree(result.response.contentAsString)["id"].asText()
    }

    @Test
    fun `POST creates edition`() {
        mockMvc.post("/api/v1/admin/colonias/editions") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(editionBody())
        }.andExpect {
            status { isCreated() }
            jsonPath("$.name") { exists() }
            jsonPath("$.price") { value(130.00) }
            jsonPath("$.maxCapacity") { value(45) }
            jsonPath("$.isOpen") { value(true) }
        }
    }

    @Test
    fun `GET lists editions`() {
        createEdition()
        mockMvc.get("/api/v1/admin/colonias/editions")
            .andExpect {
                status { isOk() }
                jsonPath("$.length()") { value(org.hamcrest.Matchers.greaterThanOrEqualTo(1)) }
            }
    }

    @Test
    fun `PUT close and open edition`() {
        val id = createEdition()
        mockMvc.put("/api/v1/admin/colonias/editions/$id/close")
            .andExpect {
                status { isOk() }
                jsonPath("$.isOpen") { value(false) }
            }
        mockMvc.put("/api/v1/admin/colonias/editions/$id/open")
            .andExpect {
                status { isOk() }
                jsonPath("$.isOpen") { value(true) }
            }
    }

    @Test
    fun `DELETE removes edition`() {
        val id = createEdition()
        mockMvc.delete("/api/v1/admin/colonias/editions/$id")
            .andExpect { status { isNoContent() } }
    }

    @Test
    fun `POST enrollment creates with correct price`() {
        val editionId = createEdition()
        val parent = parentRepository.save(
            Parent(
                name = "Col Parent",
                email = "col-${System.nanoTime()}@test.com",
                relation = ParentRelation.MAE,
            ),
        )

        val body = mapOf(
            "editionId" to editionId,
            "parentId" to parent.id.toString(),
            "childName" to "Ana",
            "childBirthDate" to "2016-03-15",
            "schoolYear" to "ANO_4",
        )

        mockMvc.post("/api/v1/colonias/enrollments") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(body)
        }.andExpect {
            status { isCreated() }
            jsonPath("$.amount") { value(130.00) }
            jsonPath("$.billingMonth") { value("2026-07") }
            jsonPath("$.childName") { value("Ana") }
            jsonPath("$.status") { value("PENDING") }
        }
    }

    @Test
    fun `Public GET returns open editions`() {
        createEdition()
        mockMvc.get("/api/v1/colonias/editions")
            .andExpect {
                status { isOk() }
                jsonPath("$.length()") { value(org.hamcrest.Matchers.greaterThanOrEqualTo(1)) }
            }
    }
}
