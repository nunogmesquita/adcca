package pt.adcca.controller

import com.fasterxml.jackson.databind.ObjectMapper
import java.math.BigDecimal
import java.time.LocalDate
import java.util.UUID
import org.hamcrest.Matchers.greaterThanOrEqualTo
import org.junit.jupiter.api.Assertions.assertEquals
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
import pt.adcca.model.FinancialCategory
import pt.adcca.model.FinancialEntry
import pt.adcca.model.enums.FinancialCategoryType
import pt.adcca.repository.FinancialCategoryRepository
import pt.adcca.repository.FinancialEntryRepository
import pt.adcca.service.RecurringEntryService

class FinancialEntryControllerIT : IntegrationTestBase() {

    @Autowired
    private lateinit var mockMvc: MockMvc

    @Autowired
    private lateinit var objectMapper: ObjectMapper

    @Autowired
    private lateinit var categoryRepository: FinancialCategoryRepository

    @Autowired
    private lateinit var entryRepository: FinancialEntryRepository

    @Autowired
    private lateinit var recurringEntryService: RecurringEntryService

    private lateinit var revenueCategory: FinancialCategory
    private lateinit var costCategory: FinancialCategory

    @BeforeEach
    fun setUp() {
        revenueCategory = categoryRepository.save(
            FinancialCategory(
                name = "IT Revenue ${System.nanoTime()}",
                type = FinancialCategoryType.REVENUE,
            ),
        )
        costCategory = categoryRepository.save(
            FinancialCategory(
                name = "IT Cost ${System.nanoTime()}",
                type = FinancialCategoryType.COST,
            ),
        )
    }

    private fun entryBody(
        categoryId: String = revenueCategory.id.toString(),
        description: String = "Test entry",
        amount: String = "200.00",
        date: String = "2024-06-15",
        isRecurring: Boolean = false,
        recurrenceEnd: String? = null,
    ): Map<String, Any?> = mapOf(
        "categoryId" to categoryId,
        "description" to description,
        "amount" to amount.toBigDecimal(),
        "date" to date,
        "isRecurring" to isRecurring,
        "recurrenceEnd" to recurrenceEnd,
    )

    private fun createEntryViaApi(body: Map<String, Any?> = entryBody()): String {
        val result = mockMvc.post("/api/v1/admin/financial/entries") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(body)
        }.andReturn()
        return objectMapper.readTree(result.response.contentAsString)["id"].asText()
    }

    @Test
    fun `POST creates a one-off entry`() {
        mockMvc.post("/api/v1/admin/financial/entries") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(entryBody())
        }.andExpect {
            status { isCreated() }
            jsonPath("$.description") { value("Test entry") }
            jsonPath("$.amount") { value(200.00) }
            jsonPath("$.date") { value("2024-06-15") }
            jsonPath("$.isRecurring") { value(false) }
            jsonPath("$.categoryName") { value(revenueCategory.name) }
            jsonPath("$.categoryType") { value("REVENUE") }
            jsonPath("$.parentEntryId") { doesNotExist() }
        }
    }

    @Test
    fun `POST creates a recurring entry`() {
        val body = entryBody(
            categoryId = costCategory.id.toString(),
            description = "Monthly maintenance",
            amount = "150.00",
            date = "2024-01-01",
            isRecurring = true,
            recurrenceEnd = "2024-12-31",
        )
        mockMvc.post("/api/v1/admin/financial/entries") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(body)
        }.andExpect {
            status { isCreated() }
            jsonPath("$.isRecurring") { value(true) }
            jsonPath("$.recurrenceEnd") { value("2024-12-31") }
            jsonPath("$.categoryType") { value("COST") }
        }
    }

    @Test
    fun `POST returns 404 for unknown category`() {
        val body = entryBody(categoryId = UUID.randomUUID().toString())
        mockMvc.post("/api/v1/admin/financial/entries") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(body)
        }.andExpect {
            status { isNotFound() }
        }
    }

    @Test
    fun `POST returns 400 when description is blank`() {
        val body = entryBody(description = "")
        mockMvc.post("/api/v1/admin/financial/entries") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(body)
        }.andExpect {
            status { isBadRequest() }
        }
    }

    @Test
    fun `GET by id returns entry`() {
        val id = createEntryViaApi()

        mockMvc.get("/api/v1/admin/financial/entries/$id")
            .andExpect {
                status { isOk() }
                jsonPath("$.id") { value(id) }
                jsonPath("$.description") { value("Test entry") }
            }
    }

    @Test
    fun `GET by id returns 404 for unknown id`() {
        mockMvc.get("/api/v1/admin/financial/entries/${UUID.randomUUID()}")
            .andExpect { status { isNotFound() } }
    }

    @Test
    fun `GET list returns all entries`() {
        createEntryViaApi()
        createEntryViaApi(entryBody(categoryId = costCategory.id.toString(), description = "Cost 1"))

        mockMvc.get("/api/v1/admin/financial/entries")
            .andExpect {
                status { isOk() }
                jsonPath("$.length()") { value(greaterThanOrEqualTo(2)) }
            }
    }

    @Test
    fun `GET list filters by type`() {
        createEntryViaApi(entryBody(categoryId = revenueCategory.id.toString(), description = "Rev"))
        createEntryViaApi(entryBody(categoryId = costCategory.id.toString(), description = "Cost"))

        mockMvc.get("/api/v1/admin/financial/entries?type=REVENUE")
            .andExpect {
                status { isOk() }
                // At least one entry with REVENUE type
                jsonPath("$[0].categoryType") { value("REVENUE") }
            }
    }

    @Test
    fun `GET list filters by categoryId`() {
        createEntryViaApi(entryBody(categoryId = revenueCategory.id.toString()))
        createEntryViaApi(entryBody(categoryId = costCategory.id.toString()))

        mockMvc.get("/api/v1/admin/financial/entries?categoryId=${costCategory.id}")
            .andExpect {
                status { isOk() }
                jsonPath("$[*].categoryId") { value(org.hamcrest.Matchers.everyItem(org.hamcrest.Matchers.`is`(costCategory.id.toString()))) }
            }
    }

    @Test
    fun `GET list filters by date range`() {
        createEntryViaApi(entryBody(date = "2024-03-15"))
        createEntryViaApi(entryBody(date = "2024-09-20"))

        mockMvc.get("/api/v1/admin/financial/entries?from=2024-01-01&to=2024-06-30")
            .andExpect {
                status { isOk() }
                jsonPath("$[*].date") { value(org.hamcrest.Matchers.everyItem(org.hamcrest.Matchers.lessThanOrEqualTo("2024-06-30"))) }
            }
    }

    @Test
    fun `GET list filters by recurring`() {
        createEntryViaApi(entryBody(isRecurring = true))
        createEntryViaApi(entryBody(isRecurring = false))

        mockMvc.get("/api/v1/admin/financial/entries?recurring=true")
            .andExpect {
                status { isOk() }
                jsonPath("$[*].isRecurring") { value(org.hamcrest.Matchers.everyItem(org.hamcrest.Matchers.`is`(true))) }
            }
    }

    @Test
    fun `PUT updates entry`() {
        val id = createEntryViaApi()

        val updateBody = mapOf(
            "description" to "Updated description",
            "amount" to BigDecimal("999.99"),
            "date" to "2024-08-01",
        )

        mockMvc.put("/api/v1/admin/financial/entries/$id") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(updateBody)
        }.andExpect {
            status { isOk() }
            jsonPath("$.description") { value("Updated description") }
            jsonPath("$.amount") { value(999.99) }
            jsonPath("$.date") { value("2024-08-01") }
        }
    }

    @Test
    fun `PUT returns 404 for unknown id`() {
        val updateBody = mapOf(
            "description" to "Any",
            "amount" to BigDecimal("100.00"),
            "date" to "2024-01-01",
        )
        mockMvc.put("/api/v1/admin/financial/entries/${UUID.randomUUID()}") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(updateBody)
        }.andExpect { status { isNotFound() } }
    }

    @Test
    fun `DELETE removes entry`() {
        val id = createEntryViaApi()

        mockMvc.delete("/api/v1/admin/financial/entries/$id")
            .andExpect { status { isNoContent() } }

        mockMvc.get("/api/v1/admin/financial/entries/$id")
            .andExpect { status { isNotFound() } }
    }

    @Test
    fun `DELETE recurring template cascades future generated children`() {
        // Create a recurring template
        val templateId = createEntryViaApi(
            entryBody(isRecurring = true, date = "2024-01-01"),
        )
        val template = entryRepository.findById(UUID.fromString(templateId)).get()

        // Simulate generated children: one in the past, one in the future
        val pastChild = entryRepository.save(
            FinancialEntry(
                category = revenueCategory,
                description = "Generated past",
                amount = BigDecimal("200.00"),
                date = LocalDate.of(2023, 6, 1),
                parentEntry = template,
            ),
        )
        val futureChild = entryRepository.save(
            FinancialEntry(
                category = revenueCategory,
                description = "Generated future",
                amount = BigDecimal("200.00"),
                date = LocalDate.now().plusMonths(1),
                parentEntry = template,
            ),
        )

        // Delete the template
        mockMvc.delete("/api/v1/admin/financial/entries/$templateId")
            .andExpect { status { isNoContent() } }

        // Template is gone
        mockMvc.get("/api/v1/admin/financial/entries/$templateId")
            .andExpect { status { isNotFound() } }

        // Future child is gone
        mockMvc.get("/api/v1/admin/financial/entries/${futureChild.id}")
            .andExpect { status { isNotFound() } }

        // Past child still exists (its parent_entry_id is set to NULL via ON DELETE SET NULL)
        mockMvc.get("/api/v1/admin/financial/entries/${pastChild.id}")
            .andExpect { status { isOk() } }
    }

    @Test
    fun `DELETE returns 404 for unknown id`() {
        mockMvc.delete("/api/v1/admin/financial/entries/${UUID.randomUUID()}")
            .andExpect { status { isNotFound() } }
    }

    // --- Recurring generation trigger ---

    @Test
    fun `POST generate-recurring creates entries for active templates`() {
        // Create a recurring template
        entryRepository.save(
            FinancialEntry(
                category = costCategory,
                description = "Recurring gen test",
                amount = BigDecimal("100.00"),
                date = LocalDate.of(2024, 1, 1),
                isRecurring = true,
            ),
        )

        mockMvc.post("/api/v1/admin/financial/entries/generate-recurring")
            .andExpect {
                status { isOk() }
                jsonPath("$.generated") { value(greaterThanOrEqualTo(1)) }
            }
    }

    @Test
    fun `POST generate-recurring is idempotent`() {
        entryRepository.save(
            FinancialEntry(
                category = revenueCategory,
                description = "Idempotent test",
                amount = BigDecimal("50.00"),
                date = LocalDate.of(2024, 1, 1),
                isRecurring = true,
            ),
        )

        // First call generates
        mockMvc.post("/api/v1/admin/financial/entries/generate-recurring")
            .andExpect { status { isOk() } }

        // Second call generates 0 (already exists for this month)
        val result = mockMvc.post("/api/v1/admin/financial/entries/generate-recurring")
            .andExpect { status { isOk() } }
            .andReturn()

        val generated = objectMapper.readTree(result.response.contentAsString)["generated"].asInt()
        assertEquals(0, generated)
    }

    @Test
    fun `a monthly copy that is deleted stays deleted on the next day's run`() {
        val template = entryRepository.save(
            FinancialEntry(
                category = costCategory,
                description = "Renda",
                amount = BigDecimal("100.00"),
                date = LocalDate.of(2024, 1, 1),
                isRecurring = true,
            ),
        )
        assertEquals(1, recurringEntryService.generateForMonth(LocalDate.of(2024, 6, 1)))
        val copy = entryRepository.findAll().single { it.parentEntry?.id == template.id }

        mockMvc.delete("/api/v1/admin/financial/entries/${copy.id}").andExpect { status { isNoContent() } }

        assertEquals(0, recurringEntryService.generateForMonth(LocalDate.of(2024, 6, 2)))
        assertEquals(1, recurringEntryService.generateForMonth(LocalDate.of(2024, 7, 1)))
    }
}
