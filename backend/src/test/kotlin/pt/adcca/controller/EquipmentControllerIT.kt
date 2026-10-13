package pt.adcca.controller

import com.fasterxml.jackson.databind.ObjectMapper
import java.time.LocalDate
import org.hamcrest.Matchers.containsString
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import org.springframework.test.web.servlet.put
import pt.adcca.IntegrationTestBase
import pt.adcca.error.Messages
import pt.adcca.model.Athlete
import pt.adcca.model.Coach
import pt.adcca.model.Document
import pt.adcca.model.Parent
import pt.adcca.model.enums.DocumentStatus
import pt.adcca.model.enums.DocumentType
import pt.adcca.model.enums.EntityType
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.DocumentRepository
import pt.adcca.repository.EquipmentItemRepository
import pt.adcca.repository.EquipmentOrderRepository
import pt.adcca.repository.ParentRepository

class EquipmentControllerIT : IntegrationTestBase() {

    @Autowired
    private lateinit var mockMvc: MockMvc

    @Autowired
    private lateinit var objectMapper: ObjectMapper

    @Autowired
    private lateinit var equipmentItemRepository: EquipmentItemRepository

    @Autowired
    private lateinit var equipmentOrderRepository: EquipmentOrderRepository

    @Autowired
    private lateinit var parentRepository: ParentRepository

    @Autowired
    private lateinit var athleteRepository: AthleteRepository

    @Autowired
    private lateinit var coachRepository: CoachRepository

    @Autowired
    private lateinit var documentRepository: DocumentRepository

    private lateinit var testAthleteId: String
    private lateinit var testCoachId: String

    @BeforeEach
    fun setup() {
        val parent = parentRepository.save(
            Parent(
                name = "Equip Parent",
                email = "equip-${System.nanoTime()}@test.com",
                relation = ParentRelation.MAE,
            ),
        )
        val athlete = athleteRepository.save(
            Athlete(
                name = "Equip Athlete",
                birthDate = LocalDate.of(2015, 3, 10),
                gender = Gender.M,
                isCaldinhasStudent = true,
                parent = parent,
            ),
        )
        testAthleteId = athlete.id.toString()

        val coach = coachRepository.save(Coach(name = "Coach Test", phone = "912345678"))
        testCoachId = coach.id.toString()
    }

    @Test
    fun `GET items returns seeded catalog`() {
        mockMvc.get("/api/v1/admin/equipment/items")
            .andExpect {
                status { isOk() }
                jsonPath("$.length()") { value(org.hamcrest.Matchers.greaterThanOrEqualTo(10)) }
                jsonPath("$[0].name") { exists() }
                jsonPath("$[0].price") { exists() }
            }
    }

    @Test
    fun `PUT updates item price`() {
        val items = equipmentItemRepository.findAllByOrderBySortOrderAsc()
        val item = items.first()

        mockMvc.put("/api/v1/admin/equipment/items/${item.id}/price") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(mapOf("price" to 99.99))
        }.andExpect {
            status { isOk() }
            jsonPath("$.price") { value(99.99) }
        }
    }

    @Test
    fun `PUT links an uploaded image document and returns a presigned url`() {
        val item = equipmentItemRepository.findAllByOrderBySortOrderAsc().first()
        val legacyImageUrl = item.imageUrl
        val document = documentRepository.save(
            Document(
                entityType = EntityType.EQUIPMENT_ITEM,
                entityId = item.id!!,
                docType = DocumentType.EQUIPMENT_IMAGE,
                fileName = "shirt.jpg",
                contentType = "image/jpeg",
                s3Key = "documents/EQUIPMENT_ITEM/${item.id}/EQUIPMENT_IMAGE/shirt.jpg",
                status = DocumentStatus.ACTIVE,
            ),
        )

        try {
            mockMvc.put("/api/v1/admin/equipment/items/${item.id}") {
                contentType = MediaType.APPLICATION_JSON
                content = objectMapper.writeValueAsString(mapOf("imageDocumentId" to document.id.toString()))
            }.andExpect {
                status { isOk() }
                jsonPath("$.imageDocumentId") { value(document.id.toString()) }
                jsonPath("$.imageUrl") { value(containsString("EQUIPMENT_IMAGE/shirt.jpg")) }
            }
        } finally {
            // equipment_items is seed data shared by every test class.
            documentRepository.deleteAll()
            equipmentItemRepository.save(item.also { it.imageDocumentId = null; it.imageUrl = legacyImageUrl })
        }
    }

    @Test
    fun `PUT rejects an image document that belongs to another item`() {
        val (item, other) = equipmentItemRepository.findAllByOrderBySortOrderAsc().take(2)
        val document = documentRepository.save(
            Document(
                entityType = EntityType.EQUIPMENT_ITEM,
                entityId = other.id!!,
                docType = DocumentType.EQUIPMENT_IMAGE,
                fileName = "other.jpg",
                contentType = "image/jpeg",
                s3Key = "documents/EQUIPMENT_ITEM/${other.id}/EQUIPMENT_IMAGE/other.jpg",
                status = DocumentStatus.ACTIVE,
            ),
        )

        mockMvc.put("/api/v1/admin/equipment/items/${item.id}") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(mapOf("imageDocumentId" to document.id.toString()))
        }.andExpect {
            status { isBadRequest() }
            jsonPath("$.detail") { value(Messages.EQUIPMENT_IMAGE_INVALID) }
        }
    }

    @Test
    fun `POST creates equipment order for athlete`() {
        val items = equipmentItemRepository.findAllByOrderBySortOrderAsc()
        val item = items.first()

        val body = mapOf(
            "athleteId" to testAthleteId,
            "items" to listOf(mapOf("itemId" to item.id.toString(), "quantity" to 1, "size" to "M")),
        )

        mockMvc.post("/api/v1/admin/equipment/orders") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(body)
        }.andExpect {
            status { isCreated() }
            jsonPath("$.athleteId") { value(testAthleteId) }
            jsonPath("$.totalAmount") { exists() }
            jsonPath("$.billingMonth") { exists() }
            jsonPath("$.status") { value("PENDING") }
            jsonPath("$.paymentStatus") { value("NOT_INVOICED") }
        }
    }

    @Test
    fun `POST creates equipment order for coach`() {
        val items = equipmentItemRepository.findAllByOrderBySortOrderAsc()
        val item = items.first()

        val body = mapOf(
            "coachId" to testCoachId,
            "items" to listOf(mapOf("itemId" to item.id.toString(), "quantity" to 2, "size" to "M")),
        )

        mockMvc.post("/api/v1/admin/equipment/orders") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(body)
        }.andExpect {
            status { isCreated() }
            jsonPath("$.coachId") { value(testCoachId) }
            jsonPath("$.coachName") { value("Coach Test") }
            jsonPath("$.athleteId") { value(null) }
        }
    }

    @Test
    fun `POST creates equipment order for recipientName`() {
        val items = equipmentItemRepository.findAllByOrderBySortOrderAsc()
        val item = items.first()

        val body = mapOf(
            "recipientName" to "João Externo",
            "items" to listOf(mapOf("itemId" to item.id.toString(), "quantity" to 1, "size" to "M")),
        )

        mockMvc.post("/api/v1/admin/equipment/orders") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(body)
        }.andExpect {
            status { isCreated() }
            jsonPath("$.recipientName") { value("João Externo") }
        }
    }

    @Test
    fun `POST order returns 400 when no recipient`() {
        val items = equipmentItemRepository.findAllByOrderBySortOrderAsc()
        val body = mapOf(
            "items" to listOf(mapOf("itemId" to items.first().id.toString(), "quantity" to 1, "size" to "M")),
        )

        mockMvc.post("/api/v1/admin/equipment/orders") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(body)
        }.andExpect {
            status { isBadRequest() }
        }
    }

    @Test
    fun `PUT updates order status freely`() {
        // Create order first
        val items = equipmentItemRepository.findAllByOrderBySortOrderAsc()
        val item = items.first()
        val createBody = mapOf(
            "athleteId" to testAthleteId,
            "items" to listOf(mapOf("itemId" to item.id.toString(), "quantity" to 1, "size" to "M")),
        )
        val createResult = mockMvc.post("/api/v1/admin/equipment/orders") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(createBody)
        }.andReturn()

        val orderId = objectMapper.readTree(createResult.response.contentAsString)["id"].asText()

        // Update PENDING → COMPLETED directly (free transition)
        mockMvc.put("/api/v1/admin/equipment/orders/$orderId/status") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(mapOf("status" to "COMPLETED"))
        }.andExpect {
            status { isOk() }
            jsonPath("$.status") { value("COMPLETED") }
        }
    }

    @Test
    fun `PUT updates payment status`() {
        val items = equipmentItemRepository.findAllByOrderBySortOrderAsc()
        val item = items.first()
        val createBody = mapOf(
            "athleteId" to testAthleteId,
            "items" to listOf(mapOf("itemId" to item.id.toString(), "quantity" to 1, "size" to "M")),
        )
        val createResult = mockMvc.post("/api/v1/admin/equipment/orders") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(createBody)
        }.andReturn()

        val orderId = objectMapper.readTree(createResult.response.contentAsString)["id"].asText()

        mockMvc.put("/api/v1/admin/equipment/orders/$orderId/payment-status") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(mapOf("paymentStatus" to "PAID"))
        }.andExpect {
            status { isOk() }
            jsonPath("$.paymentStatus") { value("PAID") }
        }
    }

    @Test
    fun `PUT bulk-update updates multiple orders`() {
        val items = equipmentItemRepository.findAllByOrderBySortOrderAsc()
        val item = items.first()

        // Create 2 orders
        val ids = (1..2).map {
            val body = mapOf(
                "recipientName" to "Bulk Test $it",
                "items" to listOf(mapOf("itemId" to item.id.toString(), "quantity" to 1, "size" to "M")),
            )
            val result = mockMvc.post("/api/v1/admin/equipment/orders") {
                contentType = MediaType.APPLICATION_JSON
                content = objectMapper.writeValueAsString(body)
            }.andReturn()
            objectMapper.readTree(result.response.contentAsString)["id"].asText()
        }

        val bulkBody = mapOf(
            "ids" to ids,
            "status" to "COMPLETED",
            "paymentStatus" to "PAID",
        )

        mockMvc.put("/api/v1/admin/equipment/orders/bulk-update") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(bulkBody)
        }.andExpect {
            status { isOk() }
            jsonPath("$.length()") { value(2) }
            jsonPath("$[0].status") { value("COMPLETED") }
            jsonPath("$[0].paymentStatus") { value("PAID") }
        }
    }

    @Test
    fun `GET orders by athlete`() {
        mockMvc.get("/api/v1/admin/equipment/orders?athleteId=$testAthleteId")
            .andExpect {
                status { isOk() }
                jsonPath("$") { isArray() }
            }
    }
}
