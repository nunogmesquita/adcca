package pt.adcca.controller

import com.fasterxml.jackson.databind.ObjectMapper
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertFalse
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
import pt.adcca.repository.FeeSuspensionRepository
import pt.adcca.repository.ParentRepository

class FeeSuspensionControllerIT : IntegrationTestBase() {

    @Autowired
    private lateinit var feeSuspensionRepository: FeeSuspensionRepository

    @Autowired
    private lateinit var mockMvc: MockMvc

    @Autowired
    private lateinit var objectMapper: ObjectMapper

    @Autowired
    private lateinit var parentRepository: ParentRepository

    private fun createParent(): Parent {
        return parentRepository.save(
            Parent(
                name = "Test Parent Susp",
                email = "susp-${System.nanoTime()}@test.com",
                relation = ParentRelation.MAE,
            ),
        )
    }

    @Test
    fun `POST creates suspension for parent`() {
        val parent = createParent()
        val body = mapOf(
            "parentId" to parent.id.toString(),
            "startDate" to "2026-01-01",
            "reason" to "Dificuldades financeiras",
        )

        mockMvc.post("/api/v1/admin/suspensions") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(body)
        }.andExpect {
            status { isCreated() }
            jsonPath("$.parentId") { value(parent.id.toString()) }
            jsonPath("$.reason") { value("Dificuldades financeiras") }
            jsonPath("$.isActive") { value(true) }
        }
    }

    @Test
    fun `POST returns 400 when no target specified`() {
        val body = mapOf(
            "startDate" to "2026-10-01",
            "reason" to "No target",
        )

        mockMvc.post("/api/v1/admin/suspensions") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(body)
        }.andExpect {
            status { isBadRequest() }
        }
    }

    @Test
    fun `GET lists suspensions by parent`() {
        val parent = createParent()
        // Create suspension first
        val body = mapOf(
            "parentId" to parent.id.toString(),
            "startDate" to "2026-10-01",
            "reason" to "Test list",
        )
        mockMvc.post("/api/v1/admin/suspensions") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(body)
        }.andExpect { status { isCreated() } }

        mockMvc.get("/api/v1/admin/suspensions?parentId=${parent.id}")
            .andExpect {
                status { isOk() }
                jsonPath("$.length()") { value(1) }
                jsonPath("$[0].reason") { value("Test list") }
            }
    }

    @Test
    fun `PUT end suspension sets end date`() {
        val parent = createParent()
        val createBody = mapOf(
            "parentId" to parent.id.toString(),
            "startDate" to "2026-10-01",
            "reason" to "To be ended",
        )
        val createResult = mockMvc.post("/api/v1/admin/suspensions") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(createBody)
        }.andReturn()

        val id = objectMapper.readTree(createResult.response.contentAsString)["id"].asText()

        mockMvc.put("/api/v1/admin/suspensions/$id/end") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(mapOf("endDate" to "2026-11-30"))
        }.andExpect {
            status { isOk() }
            jsonPath("$.endDate") { value("2026-11-30") }
        }
    }

    @Test
    fun `DELETE removes suspension`() {
        val parent = createParent()
        val createBody = mapOf(
            "parentId" to parent.id.toString(),
            "startDate" to "2026-10-01",
            "reason" to "To be deleted",
        )
        val createResult = mockMvc.post("/api/v1/admin/suspensions") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(createBody)
        }.andReturn()

        val id = objectMapper.readTree(createResult.response.contentAsString)["id"].asText()

        mockMvc.delete("/api/v1/admin/suspensions/$id")
            .andExpect { status { isNoContent() } }

        // The delete must actually be persisted, not just answered with 204.
        assertFalse(feeSuspensionRepository.existsById(UUID.fromString(id)))
    }
}
