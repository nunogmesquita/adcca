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
import java.util.UUID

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
            jsonPath("$.parentName") { value("Col Parent") }
            jsonPath("$.parentEmail") { value(parent.email) }
        }
    }

    // --- Admin enrollment CRUD ---

    private fun createEnrollment(editionId: String): Pair<String, Parent> {
        val parent = parentRepository.save(
            Parent(
                name = "Test Parent ${System.nanoTime()}",
                email = "parent-${System.nanoTime()}@test.com",
                relation = ParentRelation.PAI,
            ),
        )
        val body = mapOf(
            "editionId" to editionId,
            "parentId" to parent.id.toString(),
            "childName" to "João",
            "childBirthDate" to "2017-05-20",
            "schoolYear" to "ANO_3",
        )
        val result = mockMvc.post("/api/v1/admin/colonias/enrollments") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(body)
        }.andReturn()
        val enrollmentId = objectMapper.readTree(result.response.contentAsString)["id"].asText()
        return enrollmentId to parent
    }

    @Test
    fun `POST admin enrollment creates enrollment`() {
        val editionId = createEdition()
        val parent = parentRepository.save(
            Parent(
                name = "Admin Parent",
                email = "admin-parent-${System.nanoTime()}@test.com",
                relation = ParentRelation.MAE,
            ),
        )

        val body = mapOf(
            "editionId" to editionId,
            "parentId" to parent.id.toString(),
            "childName" to "Maria",
            "childBirthDate" to "2015-08-10",
            "schoolYear" to "ANO_5",
            "observations" to "Nota admin",
        )

        mockMvc.post("/api/v1/admin/colonias/enrollments") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(body)
        }.andExpect {
            status { isCreated() }
            jsonPath("$.childName") { value("Maria") }
            jsonPath("$.schoolYear") { value("ANO_5") }
            jsonPath("$.observations") { value("Nota admin") }
            jsonPath("$.parentName") { value("Admin Parent") }
            jsonPath("$.status") { value("PENDING") }
        }
    }

    @Test
    fun `GET admin enrollment by id`() {
        val editionId = createEdition()
        val (enrollmentId, parent) = createEnrollment(editionId)

        mockMvc.get("/api/v1/admin/colonias/enrollments/$enrollmentId")
            .andExpect {
                status { isOk() }
                jsonPath("$.id") { value(enrollmentId) }
                jsonPath("$.childName") { value("João") }
                jsonPath("$.parentName") { value(parent.name) }
                jsonPath("$.parentEmail") { value(parent.email) }
            }
    }

    @Test
    fun `GET admin enrollment returns 404 for unknown id`() {
        val fakeId = UUID.randomUUID()
        mockMvc.get("/api/v1/admin/colonias/enrollments/$fakeId")
            .andExpect {
                status { isNotFound() }
            }
    }

    @Test
    fun `PUT admin enrollment updates fields`() {
        val editionId = createEdition()
        val (enrollmentId, _) = createEnrollment(editionId)

        val updateBody = mapOf(
            "childName" to "João Atualizado",
            "childBirthDate" to "2017-06-01",
            "schoolYear" to "ANO_4",
            "observations" to "Observação atualizada",
        )

        mockMvc.put("/api/v1/admin/colonias/enrollments/$enrollmentId") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(updateBody)
        }.andExpect {
            status { isOk() }
            jsonPath("$.childName") { value("João Atualizado") }
            jsonPath("$.childBirthDate") { value("2017-06-01") }
            jsonPath("$.schoolYear") { value("ANO_4") }
            jsonPath("$.observations") { value("Observação atualizada") }
        }
    }

    @Test
    fun `PUT admin enrollment cancel changes status`() {
        val editionId = createEdition()
        val (enrollmentId, _) = createEnrollment(editionId)

        mockMvc.put("/api/v1/admin/colonias/enrollments/$enrollmentId/cancel")
            .andExpect {
                status { isOk() }
                jsonPath("$.status") { value("CANCELLED") }
            }
    }

    @Test
    fun `DELETE admin enrollment removes enrollment`() {
        val editionId = createEdition()
        val (enrollmentId, _) = createEnrollment(editionId)

        mockMvc.delete("/api/v1/admin/colonias/enrollments/$enrollmentId")
            .andExpect { status { isNoContent() } }

        // Verify gone
        mockMvc.get("/api/v1/admin/colonias/enrollments/$enrollmentId")
            .andExpect { status { isNotFound() } }
    }

    @Test
    fun `GET enrollments by edition returns list with parent info`() {
        val editionId = createEdition()
        val (_, parent) = createEnrollment(editionId)

        mockMvc.get("/api/v1/admin/colonias/editions/$editionId/enrollments")
            .andExpect {
                status { isOk() }
                jsonPath("$.length()") { value(1) }
                jsonPath("$[0].childName") { value("João") }
                jsonPath("$[0].parentName") { value(parent.name) }
                jsonPath("$[0].parentEmail") { value(parent.email) }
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
