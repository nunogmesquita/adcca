package pt.adcca.controller

import com.fasterxml.jackson.databind.ObjectMapper
import java.math.BigDecimal
import java.time.LocalDate
import java.util.UUID
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.delete
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import org.springframework.test.web.servlet.put
import pt.adcca.IntegrationTestBase
import pt.adcca.model.FinancialCategory
import pt.adcca.model.FinancialEntry
import pt.adcca.model.enums.FinancialCategoryType
import pt.adcca.model.enums.FinancialSystemKey
import pt.adcca.repository.FinancialCategoryRepository
import pt.adcca.repository.FinancialEntryRepository

class FinancialCategoryControllerIT : IntegrationTestBase() {

    @Autowired
    private lateinit var mockMvc: MockMvc

    @Autowired
    private lateinit var objectMapper: ObjectMapper

    @Autowired
    private lateinit var categoryRepository: FinancialCategoryRepository

    @Autowired
    private lateinit var entryRepository: FinancialEntryRepository

    private fun createCategoryBody(
        name: String = "Test Category ${System.nanoTime()}",
        type: String = "REVENUE",
    ): Map<String, Any> = mapOf("name" to name, "type" to type)

    private fun createCategoryViaApi(
        name: String = "Test Category ${System.nanoTime()}",
        type: String = "REVENUE",
    ): String {
        val result = mockMvc.post("/api/v1/admin/financial/categories") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(createCategoryBody(name, type))
        }.andReturn()
        return objectMapper.readTree(result.response.contentAsString)["id"].asText()
    }

    @Test
    fun `GET returns all categories including seeded defaults`() {
        mockMvc.get("/api/v1/admin/financial/categories")
            .andExpect {
                status { isOk() }
                jsonPath("$.length()") {
                    value(org.hamcrest.Matchers.greaterThanOrEqualTo(4))
                }
            }
    }

    @Test
    fun `POST creates a new category`() {
        val name = "Patrocínios ${System.nanoTime()}"
        mockMvc.post("/api/v1/admin/financial/categories") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(createCategoryBody(name, "REVENUE"))
        }.andExpect {
            status { isCreated() }
            jsonPath("$.name") { value(name) }
            jsonPath("$.type") { value("REVENUE") }
            jsonPath("$.systemKey") { value(null) }
            jsonPath("$.allowsManualEntries") { value(true) }
            jsonPath("$.id") { exists() }
        }
    }

    @Test
    fun `POST returns 409 when duplicate name and type`() {
        val name = "Duplicate ${System.nanoTime()}"
        createCategoryViaApi(name, "COST")

        mockMvc.post("/api/v1/admin/financial/categories") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(createCategoryBody(name, "COST"))
        }.andExpect {
            status { isConflict() }
        }
    }

    @Test
    fun `POST allows same name with different type`() {
        val name = "Shared Name ${System.nanoTime()}"
        createCategoryViaApi(name, "REVENUE")

        mockMvc.post("/api/v1/admin/financial/categories") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(createCategoryBody(name, "COST"))
        }.andExpect {
            status { isCreated() }
            jsonPath("$.name") { value(name) }
            jsonPath("$.type") { value("COST") }
        }
    }

    @Test
    fun `POST returns 400 when name is blank`() {
        mockMvc.post("/api/v1/admin/financial/categories") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(mapOf("name" to "", "type" to "REVENUE"))
        }.andExpect {
            status { isBadRequest() }
        }
    }

    @Test
    fun `GET by id returns category`() {
        val id = createCategoryViaApi("Get By Id ${System.nanoTime()}", "COST")

        mockMvc.get("/api/v1/admin/financial/categories/$id")
            .andExpect {
                status { isOk() }
                jsonPath("$.id") { value(id) }
                jsonPath("$.type") { value("COST") }
            }
    }

    @Test
    fun `GET by id returns 404 for unknown id`() {
        mockMvc.get("/api/v1/admin/financial/categories/${UUID.randomUUID()}")
            .andExpect {
                status { isNotFound() }
            }
    }

    @Test
    fun `PUT updates category name`() {
        val id = createCategoryViaApi("Original ${System.nanoTime()}", "REVENUE")

        val newName = "Updated ${System.nanoTime()}"
        mockMvc.put("/api/v1/admin/financial/categories/$id") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(mapOf("name" to newName, "type" to "REVENUE"))
        }.andExpect {
            status { isOk() }
            jsonPath("$.name") { value(newName) }
            jsonPath("$.id") { value(id) }
        }
    }

    @Test
    fun `PUT returns 409 when name conflicts with existing`() {
        val existingName = "Existing ${System.nanoTime()}"
        createCategoryViaApi(existingName, "REVENUE")
        val idToUpdate = createCategoryViaApi("To Update ${System.nanoTime()}", "REVENUE")

        mockMvc.put("/api/v1/admin/financial/categories/$idToUpdate") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(mapOf("name" to existingName, "type" to "REVENUE"))
        }.andExpect {
            status { isConflict() }
        }
    }

    @Test
    fun `PUT moves a category and its entries to the other type`() {
        val name = "Mistyped ${System.nanoTime()}"
        val id = createCategoryViaApi(name, "COST")
        val category = categoryRepository.findById(UUID.fromString(id)).get()
        entryRepository.save(
            FinancialEntry(
                category = category,
                description = "Patrocínio",
                amount = BigDecimal("100.00"),
                date = LocalDate.now(),
            ),
        )

        mockMvc.put("/api/v1/admin/financial/categories/$id") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(mapOf("name" to name, "type" to "REVENUE"))
        }.andExpect {
            status { isOk() }
            jsonPath("$.type") { value("REVENUE") }
        }

        mockMvc.get("/api/v1/admin/financial/entries?categoryId=$id").andExpect {
            status { isOk() }
            jsonPath("$[0].categoryType") { value("REVENUE") }
        }
    }

    @Test
    fun `PUT returns 409 when retyping a system category`() {
        val honorarios = categoryRepository.findAll().first { it.systemKey == FinancialSystemKey.HONORARIOS }

        mockMvc.put("/api/v1/admin/financial/categories/${honorarios.id}") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(mapOf("name" to honorarios.name, "type" to "REVENUE"))
        }.andExpect {
            status { isConflict() }
        }
    }

    @Test
    fun `PUT returns 400 when type is missing`() {
        val id = createCategoryViaApi()

        mockMvc.put("/api/v1/admin/financial/categories/$id") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(mapOf("name" to "Any"))
        }.andExpect {
            status { isBadRequest() }
        }
    }

    @Test
    fun `PUT returns 404 for unknown id`() {
        mockMvc.put("/api/v1/admin/financial/categories/${UUID.randomUUID()}") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(mapOf("name" to "Any", "type" to "REVENUE"))
        }.andExpect {
            status { isNotFound() }
        }
    }

    @Test
    fun `DELETE removes category without entries`() {
        val id = createCategoryViaApi("To Delete ${System.nanoTime()}", "COST")

        mockMvc.delete("/api/v1/admin/financial/categories/$id")
            .andExpect { status { isNoContent() } }

        // Verify gone
        mockMvc.get("/api/v1/admin/financial/categories/$id")
            .andExpect { status { isNotFound() } }
    }

    @Test
    fun `DELETE returns 409 when category has entries`() {
        val category = categoryRepository.save(
            FinancialCategory(
                name = "With Entries ${System.nanoTime()}",
                type = FinancialCategoryType.COST,
            ),
        )
        entryRepository.save(
            FinancialEntry(
                category = category,
                description = "Some expense",
                amount = BigDecimal("100.00"),
                date = LocalDate.now(),
            ),
        )

        mockMvc.delete("/api/v1/admin/financial/categories/${category.id}")
            .andExpect { status { isConflict() } }
    }

    @Test
    fun `DELETE returns 404 for unknown id`() {
        mockMvc.delete("/api/v1/admin/financial/categories/${UUID.randomUUID()}")
            .andExpect { status { isNotFound() } }
    }
}
