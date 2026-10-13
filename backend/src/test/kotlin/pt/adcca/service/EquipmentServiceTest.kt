package pt.adcca.service

import java.math.BigDecimal
import java.time.Instant
import java.time.LocalDate
import java.util.Optional
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.mockito.InjectMocks
import org.mockito.Mock
import org.mockito.junit.jupiter.MockitoExtension
import org.mockito.kotlin.any
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import pt.adcca.error.BadRequestException
import pt.adcca.error.NotFoundException
import pt.adcca.model.Activity
import pt.adcca.model.Athlete
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.EquipmentItem
import pt.adcca.model.EquipmentKitGroup
import pt.adcca.model.Parent
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.EquipmentItemRepository
import pt.adcca.repository.EquipmentKitGroupRepository

@ExtendWith(MockitoExtension::class)
class EquipmentServiceTest {

    @InjectMocks
    private lateinit var service: EquipmentService

    @Mock
    private lateinit var equipmentItemRepository: EquipmentItemRepository

    @Mock
    private lateinit var enrollmentRepository: EnrollmentRepository

    @Mock
    private lateinit var athleteRepository: AthleteRepository

    @Mock
    private lateinit var kitGroupRepository: EquipmentKitGroupRepository

    @Mock
    private lateinit var documentService: DocumentService

    private fun createItem(name: String, price: BigDecimal, sport: String? = "Futsal", isKit: Boolean = true): EquipmentItem {
        val item = EquipmentItem(
            name = name,
            category = if (isKit) "Kit" else "Extra",
            sport = sport,
            price = price,
            isKitItem = isKit,
            kitGroup = sport,
            sortOrder = 1,
        )
        item.id = UUID.randomUUID()
        return item
    }

    private fun createParent(): Parent {
        val parent = Parent(name = "Maria", email = "maria@test.com", relation = ParentRelation.MAE)
        parent.id = UUID.randomUUID()
        parent.createdAt = Instant.now()
        parent.updatedAt = Instant.now()
        return parent
    }

    private fun createAthlete(parent: Parent): Athlete {
        val athlete = Athlete(
            name = "Tomás", birthDate = LocalDate.of(2015, 5, 10),
            gender = Gender.M, isCaldinhasStudent = true, parent = parent,
        )
        athlete.id = UUID.randomUUID()
        athlete.createdAt = Instant.now()
        athlete.updatedAt = Instant.now()
        return athlete
    }

    private fun createEnrollment(athlete: Athlete, parent: Parent, sport: String): Enrollment {
        val submission = EnrollmentSubmission(
            athlete = athlete, parent = parent, season = "2026/2027",
            consentCancel = true, consentData = true,
        )
        submission.id = UUID.randomUUID()
        submission.createdAt = Instant.now()
        submission.updatedAt = Instant.now()

        val activity = Activity(sport = sport, level = "PETIZES", season = "2026/2027",
            price = BigDecimal("30.00"), location = "Pavilhão")
        activity.id = UUID.randomUUID()

        val enrollment = Enrollment(submission = submission, athlete = athlete, activity = activity,
            status = EnrollmentStatus.ACTIVE)
        enrollment.id = UUID.randomUUID()
        enrollment.createdAt = Instant.now()
        enrollment.updatedAt = Instant.now()
        return enrollment
    }

    @Test
    fun `listAll returns items ordered`() {
        val items = listOf(createItem("Camisola", BigDecimal("25.00")))
        whenever(equipmentItemRepository.findAllByOrderBySortOrderAsc()).thenReturn(items)

        val result = service.listAll()

        assertEquals(1, result.size)
        assertEquals("Camisola", result[0].name)
    }

    @Test
    fun `findBySportAndLevel delegates to repository`() {
        val items = listOf(createItem("Camisola", BigDecimal("25.00")))
        whenever(equipmentItemRepository.findBySportAndLevel("Futsal", "PETIZES")).thenReturn(items)

        val result = service.findBySportAndLevel("Futsal", "PETIZES")

        assertEquals(1, result.size)
    }

    @Test
    fun `updatePrice updates and saves`() {
        val item = createItem("Camisola", BigDecimal("25.00"))
        whenever(equipmentItemRepository.findById(item.id!!)).thenReturn(Optional.of(item))
        whenever(equipmentItemRepository.save(any<EquipmentItem>())).thenAnswer { it.arguments[0] }

        val result = service.updatePrice(item.id!!, BigDecimal("30.00"))

        assertEquals(BigDecimal("30.00"), result.price)
    }

    @Test
    fun `updatePrice throws when not found`() {
        val id = UUID.randomUUID()
        whenever(equipmentItemRepository.findById(id)).thenReturn(Optional.empty())

        assertThrows(NotFoundException::class.java) {
            service.updatePrice(id, BigDecimal("10.00"))
        }
    }

    @Test
    fun `findItemsForAthlete returns kits grouped by sport plus extras`() {
        val parent = createParent()
        val athlete = createAthlete(parent)
        val enrollment = createEnrollment(athlete, parent, "Futsal")

        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(enrollmentRepository.findByAthleteId(athlete.id!!)).thenReturn(listOf(enrollment))

        val kitItem = createItem("Camisola Futsal", BigDecimal("25.00"), "Futsal", true)
        val extraItem = createItem("Mochila", BigDecimal("18.00"), null, false)
        whenever(equipmentItemRepository.findByActiveTrueAndSportInAndIsKitItemTrueOrderBySortOrderAsc(listOf("Futsal")))
            .thenReturn(listOf(kitItem))
        whenever(equipmentItemRepository.findByActiveTrueAndIsKitItemFalseOrderBySortOrderAsc())
            .thenReturn(listOf(extraItem))

        val result = service.findItemsForAthlete(athlete.id!!)

        assertEquals(1, result.kits.size)
        assertEquals(1, result.kits["Futsal"]?.size)
        assertEquals("Camisola Futsal", result.kits["Futsal"]!![0].name)
        assertEquals(1, result.extras.size)
        assertEquals("Mochila", result.extras[0].name)
    }

    @Test
    fun `findItemsForAthlete throws when no active enrollments`() {
        val parent = createParent()
        val athlete = createAthlete(parent)

        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(enrollmentRepository.findByAthleteId(athlete.id!!)).thenReturn(emptyList())

        assertThrows(BadRequestException::class.java) {
            service.findItemsForAthlete(athlete.id!!)
        }
    }

    // --- Item CRUD tests ---

    @Test
    fun `createItem creates and saves new item`() {
        whenever(equipmentItemRepository.findAllByOrderBySortOrderAsc()).thenReturn(
            listOf(createItem("Existing", BigDecimal("10.00")).also { it.sortOrder = 5 }),
        )
        whenever(equipmentItemRepository.save(any<EquipmentItem>())).thenAnswer { it.arguments[0] }

        val result = service.createItem(
            name = "New Item",
            category = "Extra",
            sport = null,
            level = null,
            price = BigDecimal("15.00"),
            availableSizes = listOf("S", "M", "L"),
            sortOrder = null,
        )

        assertEquals("New Item", result.name)
        assertEquals("Extra", result.category)
        assertEquals(BigDecimal("15.00"), result.price)
        assertEquals(listOf("S", "M", "L"), result.availableSizes)
        assertEquals(6, result.sortOrder) // auto-calculated: max(5) + 1
        assertEquals(true, result.active)
    }

    @Test
    fun `createItem uses explicit sortOrder when provided`() {
        whenever(equipmentItemRepository.save(any<EquipmentItem>())).thenAnswer { it.arguments[0] }

        val result = service.createItem(
            name = "Item",
            category = "Kit",
            sport = "Futsal",
            level = null,
            price = BigDecimal("20.00"),
            availableSizes = null,
            sortOrder = 99,
        )

        assertEquals(99, result.sortOrder)
    }

    @Test
    fun `updateItem updates only provided fields`() {
        val item = createItem("Original", BigDecimal("10.00"), "Futsal", true)
        whenever(equipmentItemRepository.findById(item.id!!)).thenReturn(Optional.of(item))
        whenever(equipmentItemRepository.save(any<EquipmentItem>())).thenAnswer { it.arguments[0] }

        val result = service.updateItem(
            itemId = item.id!!,
            name = "Updated Name",
            category = null,
            sport = null,
            level = null,
            price = BigDecimal("30.00"),
            availableSizes = null,
            sortOrder = null,
        )

        assertEquals("Updated Name", result.name)
        assertEquals(BigDecimal("30.00"), result.price)
        assertEquals("Kit", result.category) // unchanged
        assertEquals("Futsal", result.sport) // unchanged
    }

    @Test
    fun `updateItem links a validated image document and drops the legacy path`() {
        val item = createItem("Shirt", BigDecimal("10.00")).also { it.imageUrl = "/images/equipments/shirt.jpg" }
        val documentId = UUID.randomUUID()
        whenever(equipmentItemRepository.findById(item.id!!)).thenReturn(Optional.of(item))
        whenever(equipmentItemRepository.save(any<EquipmentItem>())).thenAnswer { it.arguments[0] }

        val result = service.updateItem(
            itemId = item.id!!,
            name = null,
            category = null,
            sport = null,
            level = null,
            price = null,
            availableSizes = null,
            sortOrder = null,
            imageDocumentId = documentId,
        )

        verify(documentService).validateEquipmentImage(documentId, item.id!!)
        assertEquals(documentId, result.imageDocumentId)
        assertNull(result.imageUrl)
    }

    @Test
    fun `updateItem rejects an image document that is not this item's`() {
        val item = createItem("Shirt", BigDecimal("10.00"))
        val documentId = UUID.randomUUID()
        whenever(equipmentItemRepository.findById(item.id!!)).thenReturn(Optional.of(item))
        whenever(documentService.validateEquipmentImage(documentId, item.id!!))
            .thenThrow(BadRequestException("invalid"))

        assertThrows(BadRequestException::class.java) {
            service.updateItem(
                itemId = item.id!!,
                name = null,
                category = null,
                sport = null,
                level = null,
                price = null,
                availableSizes = null,
                sortOrder = null,
                imageDocumentId = documentId,
            )
        }
        verify(equipmentItemRepository, never()).save(any<EquipmentItem>())
    }

    @Test
    fun `updateItem removeImage unlinks and deletes the image document`() {
        val documentId = UUID.randomUUID()
        val item = createItem("Shirt", BigDecimal("10.00")).also { it.imageDocumentId = documentId }
        whenever(equipmentItemRepository.findById(item.id!!)).thenReturn(Optional.of(item))
        whenever(equipmentItemRepository.save(any<EquipmentItem>())).thenAnswer { it.arguments[0] }

        val result = service.updateItem(
            itemId = item.id!!,
            name = null,
            category = null,
            sport = null,
            level = null,
            price = null,
            availableSizes = null,
            sortOrder = null,
            removeImage = true,
        )

        assertNull(result.imageDocumentId)
        verify(documentService).deleteDocumentAfterOwnerCommit(documentId)
    }

    @Test
    fun `imageUrlOf presigns the image document and falls back to the legacy path`() {
        val documentId = UUID.randomUUID()
        val withDocument = createItem("Shirt", BigDecimal("10.00")).also { it.imageDocumentId = documentId }
        val legacy = createItem("Socks", BigDecimal("5.00")).also { it.imageUrl = "/images/equipments/socks.jpg" }
        whenever(documentService.getDownloadUrl(documentId)).thenReturn("https://s3/presigned")

        assertEquals("https://s3/presigned", service.imageUrlOf(withDocument))
        assertEquals("/images/equipments/socks.jpg", service.imageUrlOf(legacy))
    }

    @Test
    fun `updateItem throws when item not found`() {
        val id = UUID.randomUUID()
        whenever(equipmentItemRepository.findById(id)).thenReturn(Optional.empty())

        assertThrows(NotFoundException::class.java) {
            service.updateItem(id, "Name", null, null, null, null, null, null, null)
        }
    }

    @Test
    fun `deactivateItem sets active to false`() {
        val item = createItem("Item", BigDecimal("10.00"))
        assertEquals(true, item.active)
        whenever(equipmentItemRepository.findById(item.id!!)).thenReturn(Optional.of(item))
        whenever(equipmentItemRepository.save(any<EquipmentItem>())).thenAnswer { it.arguments[0] }

        val result = service.deactivateItem(item.id!!)

        assertEquals(false, result.active)
    }

    @Test
    fun `deactivateItem throws when item not found`() {
        val id = UUID.randomUUID()
        whenever(equipmentItemRepository.findById(id)).thenReturn(Optional.empty())

        assertThrows(NotFoundException::class.java) {
            service.deactivateItem(id)
        }
    }

    // --- Kit Group CRUD tests ---

    @Test
    fun `createKitGroup creates group and associates items`() {
        val item1 = createItem("T-shirt", BigDecimal("25.00"), null, false)
        val item2 = createItem("Calções", BigDecimal("15.00"), null, false)

        whenever(kitGroupRepository.save(any<EquipmentKitGroup>())).thenAnswer { it.arguments[0] }
        whenever(equipmentItemRepository.findAllById(listOf(item1.id!!, item2.id!!)))
            .thenReturn(listOf(item1, item2))
        whenever(equipmentItemRepository.saveAll(any<List<EquipmentItem>>()))
            .thenAnswer { it.arguments[0] }

        val result = service.createKitGroup(
            name = "Futsal",
            price = BigDecimal("45.00"),
            sport = "Futsal",
            itemIds = listOf(item1.id!!, item2.id!!),
        )

        assertEquals("Futsal", result.name)
        assertEquals(BigDecimal("45.00"), result.price)
        assertEquals("Futsal", result.sport)
        // Items should be updated
        assertEquals(true, item1.isKitItem)
        assertEquals("Futsal", item1.kitGroup)
        assertEquals("Futsal", item1.sport)
        assertEquals(true, item2.isKitItem)
    }

    @Test
    fun `updateKitGroup updates price and re-associates items`() {
        val group = EquipmentKitGroup("Futsal", BigDecimal("45.00"), "Futsal")
        val oldItem = createItem("Old item", BigDecimal("10.00"), "Futsal", true).also {
            it.kitGroup = "Futsal"
        }
        val newItem = createItem("New item", BigDecimal("20.00"), null, false)

        whenever(kitGroupRepository.findById("Futsal")).thenReturn(Optional.of(group))
        whenever(kitGroupRepository.save(any<EquipmentKitGroup>())).thenAnswer { it.arguments[0] }
        whenever(equipmentItemRepository.findByKitGroup("Futsal")).thenReturn(listOf(oldItem))
        whenever(equipmentItemRepository.saveAll(any<List<EquipmentItem>>()))
            .thenAnswer { it.arguments[0] }
        whenever(equipmentItemRepository.findAllById(listOf(newItem.id!!)))
            .thenReturn(listOf(newItem))

        val result = service.updateKitGroup(
            name = "Futsal",
            price = BigDecimal("50.00"),
            sport = null,
            itemIds = listOf(newItem.id!!),
        )

        assertEquals(BigDecimal("50.00"), result.price)
        // Old item should be unlinked
        assertEquals(false, oldItem.isKitItem)
        assertEquals(null, oldItem.kitGroup)
        // New item should be linked
        assertEquals(true, newItem.isKitItem)
        assertEquals("Futsal", newItem.kitGroup)
    }

    @Test
    fun `updateKitGroup throws when not found`() {
        whenever(kitGroupRepository.findById("Unknown")).thenReturn(Optional.empty())

        assertThrows(NotFoundException::class.java) {
            service.updateKitGroup("Unknown", null, null, null)
        }
    }

    @Test
    fun `deleteKitGroup unlinks items and deletes group`() {
        val group = EquipmentKitGroup("Futsal", BigDecimal("45.00"), "Futsal")
        val item = createItem("T-shirt", BigDecimal("25.00"), "Futsal", true).also {
            it.kitGroup = "Futsal"
        }

        whenever(kitGroupRepository.findById("Futsal")).thenReturn(Optional.of(group))
        whenever(equipmentItemRepository.findByKitGroup("Futsal")).thenReturn(listOf(item))
        whenever(equipmentItemRepository.saveAll(any<List<EquipmentItem>>()))
            .thenAnswer { it.arguments[0] }

        service.deleteKitGroup("Futsal")

        assertEquals(false, item.isKitItem)
        assertEquals(null, item.kitGroup)
    }

    @Test
    fun `deleteKitGroup throws when not found`() {
        whenever(kitGroupRepository.findById("Unknown")).thenReturn(Optional.empty())

        assertThrows(NotFoundException::class.java) {
            service.deleteKitGroup("Unknown")
        }
    }
}
