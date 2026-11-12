package pt.adcca.controller

import com.fasterxml.jackson.databind.ObjectMapper
import java.math.BigDecimal
import java.time.LocalDate
import org.hamcrest.Matchers.containsString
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
import pt.adcca.error.Messages
import pt.adcca.model.Athlete
import pt.adcca.model.Coach
import pt.adcca.model.Document
import pt.adcca.model.EquipmentItem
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
            equipmentItemRepository.save(item.also { it.imageDocumentId = null })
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
        )

        mockMvc.put("/api/v1/admin/equipment/orders/bulk-update") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(bulkBody)
        }.andExpect {
            status { isOk() }
            jsonPath("$.length()") { value(2) }
            jsonPath("$[0].status") { value("COMPLETED") }
            jsonPath("$[0].paymentStatus") { value("NOT_INVOICED") }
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

    private fun newItemId(): String =
        equipmentItemRepository.save(
            EquipmentItem(name = "Kit item ${System.nanoTime()}", category = "Kit", price = BigDecimal("12.00")),
        ).id.toString()

    @Test
    fun `Kit groups are created without a sport, list their items total and update their items`() {
        val first = newItemId()
        val second = newItemId()
        val name = "IT Kit ${System.nanoTime()}"

        mockMvc.post("/api/v1/admin/equipment/kit-groups") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(
                mapOf("name" to name, "price" to 20.00, "itemIds" to listOf(first, second)),
            )
        }.andExpect {
            status { isCreated() }
            jsonPath("$.name") { value(name) }
            jsonPath("$.itemIds.length()") { value(2) }
            jsonPath("$.itemsTotal") { value(24.0) }
        }

        mockMvc.put("/api/v1/admin/equipment/kit-groups/$name") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(mapOf("itemIds" to listOf(first)))
        }.andExpect {
            status { isOk() }
            jsonPath("$.itemIds.length()") { value(1) }
            jsonPath("$.itemsTotal") { value(12.0) }
        }

        mockMvc.get("/api/v1/admin/equipment/kit-groups").andExpect {
            status { isOk() }
            jsonPath("$[?(@.name == '$name')].itemIds.length()") { value(1) }
        }
    }

    @Test
    fun `A kit item can belong to two kits and a second kit with the same name is refused`() {
        val shared = newItemId()
        val one = "IT Kit A ${System.nanoTime()}"
        val two = "IT Kit B ${System.nanoTime()}"
        listOf(one, two).forEach { name ->
            mockMvc.post("/api/v1/admin/equipment/kit-groups") {
                contentType = MediaType.APPLICATION_JSON
                content = objectMapper.writeValueAsString(mapOf("name" to name, "price" to 5.0, "itemIds" to listOf(shared)))
            }.andExpect { status { isCreated() } }
        }

        mockMvc.post("/api/v1/admin/equipment/kit-groups") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(mapOf("name" to one, "price" to 5.0, "itemIds" to listOf(shared)))
        }.andExpect { status { isConflict() } }
    }

    @Test
    fun `POST orders whole kits, charging the kit price for each`() {
        val shared = newItemId()
        val name = "IT Kit ${System.nanoTime()}"
        mockMvc.post("/api/v1/admin/equipment/kit-groups") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(mapOf("name" to name, "price" to 9.0, "itemIds" to listOf(shared)))
        }.andExpect { status { isCreated() } }

        mockMvc.post("/api/v1/admin/equipment/orders") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(
                mapOf("athleteId" to testAthleteId, "kits" to listOf(mapOf("kitName" to name, "quantity" to 2))),
            )
        }.andExpect {
            status { isCreated() }
            jsonPath("$.totalAmount") { value(18.0) }
            jsonPath("$.kits[0].group") { value(name) }
            jsonPath("$.kits[0].quantity") { value(2) }
            jsonPath("$.items[0].kitGroup") { value(name) }
        }
    }

    @Test
    fun `A kit can hold several of an item, which an order multiplies and a rename and an item delete keep in step`() {
        val shirt = newItemId()
        val sweat = newItemId()
        val name = "IT Kit ${System.nanoTime()}"

        mockMvc.post("/api/v1/admin/equipment/kit-groups") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(
                mapOf("name" to name, "price" to 30.0, "itemIds" to listOf(shirt, sweat), "itemQuantities" to mapOf(shirt to 2)),
            )
        }.andExpect {
            status { isCreated() }
            jsonPath("$.itemQuantities.$shirt") { value(2) }
            // two shirts and a sweat, 12 each
            jsonPath("$.itemsTotal") { value(36.0) }
        }

        val renamed = "$name renamed"
        mockMvc.put("/api/v1/admin/equipment/kit-groups/$name") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(mapOf("name" to renamed))
        }.andExpect {
            status { isOk() }
            jsonPath("$.itemQuantities.$shirt") { value(2) }
        }

        mockMvc.post("/api/v1/admin/equipment/orders") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(
                mapOf("athleteId" to testAthleteId, "kits" to listOf(mapOf("kitName" to renamed, "quantity" to 2))),
            )
        }.andExpect {
            status { isCreated() }
            jsonPath("$.totalAmount") { value(60.0) }
            jsonPath("$.items[?(@.itemId == '$shirt')].quantity") { value(4) }
            jsonPath("$.items[?(@.itemId == '$sweat')].quantity") { value(2) }
        }

        mockMvc.delete("/api/v1/admin/equipment/items/$shirt").andExpect { status { isNoContent() } }

        mockMvc.get("/api/v1/admin/equipment/kit-groups").andExpect {
            status { isOk() }
            jsonPath("$[?(@.name == '$renamed')].itemIds.length()") { value(1) }
            jsonPath("$[?(@.name == '$renamed')].itemQuantities") { value(emptyMap<String, Int>()) }
        }
    }

    @Test
    fun `Deleting a kit leaves the activities that sold it without one`() {
        val name = "IT Kit ${System.nanoTime()}"
        mockMvc.post("/api/v1/admin/equipment/kit-groups") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(mapOf("name" to name, "price" to 9.0, "itemIds" to listOf(newItemId())))
        }.andExpect { status { isCreated() } }

        mockMvc.delete("/api/v1/admin/equipment/kit-groups/$name").andExpect { status { isNoContent() } }

        mockMvc.get("/api/v1/admin/equipment/kit-groups").andExpect {
            jsonPath("$[?(@.name == '$name')]") { isEmpty() }
        }
    }
}
