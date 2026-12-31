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
import pt.adcca.error.ConflictException
import pt.adcca.error.NotFoundException
import pt.adcca.model.Activity
import pt.adcca.model.Athlete
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.EquipmentItem
import pt.adcca.model.EquipmentKitGroup
import pt.adcca.model.Parent
import pt.adcca.model.Season
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.EquipmentItemRepository
import pt.adcca.repository.EquipmentKitGroupRepository
import pt.adcca.repository.EquipmentOrderRepository
import pt.adcca.repository.SeasonRepository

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
    private lateinit var activityRepository: ActivityRepository

    @Mock
    private lateinit var documentService: DocumentService

    @Mock
    private lateinit var equipmentOrderRepository: EquipmentOrderRepository

    @Mock
    private lateinit var seasonRepository: SeasonRepository

    private fun createItem(name: String, price: BigDecimal, sport: String? = "Futsal"): EquipmentItem {
        val item = EquipmentItem(name = name, category = "Kit", sport = sport, price = price, sortOrder = 1)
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

    private fun createEnrollment(
        athlete: Athlete,
        parent: Parent,
        sport: String,
        kit: EquipmentKitGroup? = null,
        season: String = "2026/2027",
    ): Enrollment {
        val submission = EnrollmentSubmission(
            athlete = athlete, parent = parent, season = season,
            consentCancel = true, consentData = true,
        )
        submission.id = UUID.randomUUID()
        submission.createdAt = Instant.now()
        submission.updatedAt = Instant.now()

        val activity = Activity(sport = sport, level = "PETIZES", season = season,
            price = BigDecimal("30.00"), location = "Pavilhão", kit = kit)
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
    fun `findItemsForAthlete returns the kits of the athlete's activities plus every item to buy on its own`() {
        val parent = createParent()
        val athlete = createAthlete(parent)
        val kitItem = createItem("Camisola Futsal", BigDecimal("25.00"))
        val retired = createItem("Camisola antiga", BigDecimal("20.00")).also { it.active = false }
        val kit = EquipmentKitGroup("Futsal", BigDecimal("40.00"), mutableSetOf(kitItem, retired))
        val enrollment = createEnrollment(athlete, parent, "Futsal", kit)
        val noKit = createEnrollment(athlete, parent, "Xadrez")

        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(enrollmentRepository.findByAthleteId(athlete.id!!)).thenReturn(listOf(enrollment, noKit))
        whenever(kitGroupRepository.findAllWithItemsByName(listOf("Futsal"))).thenReturn(listOf(kit))
        val extraItem = createItem("Mochila", BigDecimal("18.00"), null)
        // The shirt of another sport's kit is on offer too: any athlete can buy any item.
        whenever(equipmentItemRepository.findByActiveTrueOrderBySortOrderAsc())
            .thenReturn(listOf(kitItem, extraItem))

        val result = service.findItemsForAthlete(athlete.id!!)

        assertEquals(listOf("Futsal"), result.kits.map { it.name })
        assertEquals(BigDecimal("40.00"), result.kits.single().price)
        assertEquals(listOf("Camisola Futsal"), result.kits.single().items.map { it.name })
        assertEquals(listOf("Camisola Futsal", "Mochila"), result.extras.map { it.name })
    }

    @Test
    fun `findItemsForAthlete offers each kit once when two activities share it`() {
        val parent = createParent()
        val athlete = createAthlete(parent)
        val kit = EquipmentKitGroup("Futsal", BigDecimal("40.00"), mutableSetOf(createItem("Camisola", BigDecimal("25.00"))))
        val first = createEnrollment(athlete, parent, "Futsal", kit)
        val second = createEnrollment(athlete, parent, "Futsal", kit)

        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(enrollmentRepository.findByAthleteId(athlete.id!!)).thenReturn(listOf(first, second))
        whenever(kitGroupRepository.findAllWithItemsByName(listOf("Futsal"))).thenReturn(listOf(kit))
        whenever(equipmentItemRepository.findByActiveTrueOrderBySortOrderAsc()).thenReturn(emptyList())

        assertEquals(1, service.findItemsForAthlete(athlete.id!!).kits.size)
    }

    @Test
    fun `findItemsForAthlete offers this season's kit, or last season's before the athlete renews`() {
        val parent = createParent()
        val athlete = createAthlete(parent)
        val old = EquipmentKitGroup("Petizes", BigDecimal("35.00"), mutableSetOf(createItem("Calção", BigDecimal("10.00"))))
        val new = EquipmentKitGroup("Benjamins", BigDecimal("40.00"), mutableSetOf(createItem("Camisola", BigDecimal("25.00"))))
        val older = createEnrollment(athlete, parent, "Futsal", kit = null, season = "2024/2025")
        val last = createEnrollment(athlete, parent, "Futsal", old, season = "2025/2026")
        val current = createEnrollment(athlete, parent, "Futsal", new)
        whenever(seasonRepository.findByIsActiveTrue()).thenReturn(Optional.of(Season(name = "2026/2027", isActive = true)))
        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(kitGroupRepository.findAllWithItemsByName(listOf("Petizes"))).thenReturn(listOf(old))
        whenever(kitGroupRepository.findAllWithItemsByName(listOf("Benjamins"))).thenReturn(listOf(new))
        whenever(enrollmentRepository.findByAthleteId(athlete.id!!))
            .thenReturn(listOf(last, older), listOf(last, older, current))

        assertEquals(listOf("Petizes"), service.findItemsForAthlete(athlete.id!!).kits.map { it.name })
        assertEquals(listOf("Benjamins"), service.findItemsForAthlete(athlete.id!!).kits.map { it.name })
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
        val item = createItem("Original", BigDecimal("10.00"), "Futsal")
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
    fun `updateItem links a validated image document`() {
        val item = createItem("Shirt", BigDecimal("10.00"))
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
    fun `imageUrlOf presigns the image document`() {
        val documentId = UUID.randomUUID()
        val withDocument = createItem("Shirt", BigDecimal("10.00")).also { it.imageDocumentId = documentId }
        val withoutImage = createItem("Socks", BigDecimal("5.00"))
        whenever(documentService.getDownloadUrl(documentId)).thenReturn("https://s3/presigned")

        assertEquals("https://s3/presigned", service.imageUrlOf(withDocument))
        assertNull(service.imageUrlOf(withoutImage))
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
    fun `deleteItem deletes the item and takes it out of its kits`() {
        val item = createItem("T-shirt", BigDecimal("25.00"))
        val other = createItem("Shorts", BigDecimal("15.00"))
        val group = EquipmentKitGroup("Futsal", BigDecimal("35.00"), mutableSetOf(item, other))
        whenever(equipmentItemRepository.findById(item.id!!)).thenReturn(Optional.of(item))
        whenever(kitGroupRepository.findAllWithItems()).thenReturn(listOf(group))

        service.deleteItem(item.id!!)

        verify(equipmentItemRepository).delete(item)
        assertEquals(listOf(other), group.items.toList())
    }

    @Test
    fun `deleteItem throws when item not found`() {
        val id = UUID.randomUUID()
        whenever(equipmentItemRepository.findById(id)).thenReturn(Optional.empty())

        assertThrows(NotFoundException::class.java) {
            service.deleteItem(id)
        }
    }

    // --- Kit Group CRUD tests ---

    @Test
    fun `createKitGroup creates the kit with the chosen items`() {
        val item1 = createItem("T-shirt", BigDecimal("25.00"), null)
        val item2 = createItem("Calções", BigDecimal("15.00"), null)

        whenever(kitGroupRepository.existsById("Futsal")).thenReturn(false)
        whenever(kitGroupRepository.save(any<EquipmentKitGroup>())).thenAnswer { it.arguments[0] }
        whenever(equipmentItemRepository.findAllById(listOf(item1.id!!, item2.id!!)))
            .thenReturn(listOf(item1, item2))

        val result = service.createKitGroup("Futsal", BigDecimal("45.00"), listOf(item1.id!!, item2.id!!))

        assertEquals("Futsal", result.name)
        assertEquals(BigDecimal("45.00"), result.price)
        assertEquals(setOf(item1, item2), result.items)
    }

    @Test
    fun `createKitGroup keeps the counts above one for the items in the kit`() {
        val shirt = createItem("T-shirt", BigDecimal("25.00"), null)
        val sweat = createItem("Sweat", BigDecimal("30.00"), null)
        val outside = UUID.randomUUID()
        whenever(kitGroupRepository.existsById("Futsal")).thenReturn(false)
        whenever(kitGroupRepository.save(any<EquipmentKitGroup>())).thenAnswer { it.arguments[0] }
        whenever(equipmentItemRepository.findAllById(listOf(shirt.id!!, sweat.id!!)))
            .thenReturn(listOf(shirt, sweat))

        val result = service.createKitGroup(
            "Futsal",
            BigDecimal("60.00"),
            listOf(shirt.id!!, sweat.id!!),
            mapOf(shirt.id!! to 2, sweat.id!! to 1, outside to 3),
        )

        assertEquals(mapOf(shirt.id!! to 2), result.itemQuantities)
        assertEquals(2, result.quantityOf(shirt))
        assertEquals(1, result.quantityOf(sweat))
    }

    @Test
    fun `createKitGroup refuses a count outside 1 to 10`() {
        val shirt = createItem("T-shirt", BigDecimal("25.00"), null)
        whenever(kitGroupRepository.existsById("Futsal")).thenReturn(false)
        whenever(equipmentItemRepository.findAllById(listOf(shirt.id!!))).thenReturn(listOf(shirt))

        listOf(0, 11).forEach { count ->
            assertThrows(BadRequestException::class.java) {
                service.createKitGroup("Futsal", BigDecimal("45.00"), listOf(shirt.id!!), mapOf(shirt.id!! to count))
            }
        }
    }

    @Test
    fun `updateKitGroup keeps the counts of the items that stay when only the items change`() {
        val shirt = createItem("T-shirt", BigDecimal("25.00"), null)
        val sweat = createItem("Sweat", BigDecimal("30.00"), null)
        val group = EquipmentKitGroup(
            "Futsal",
            BigDecimal("60.00"),
            mutableSetOf(shirt, sweat),
            mutableMapOf(shirt.id!! to 2, sweat.id!! to 3),
        )
        whenever(kitGroupRepository.findAllWithItemsByName(listOf("Futsal"))).thenReturn(listOf(group))
        whenever(kitGroupRepository.save(any<EquipmentKitGroup>())).thenAnswer { it.arguments[0] }
        whenever(equipmentItemRepository.findAllById(listOf(shirt.id!!))).thenReturn(listOf(shirt))

        val result = service.updateKitGroup("Futsal", null, listOf(shirt.id!!))

        assertEquals(mapOf(shirt.id!! to 2), result.itemQuantities)
    }

    @Test
    fun `updateKitGroup replaces the counts when they are given`() {
        val shirt = createItem("T-shirt", BigDecimal("25.00"), null)
        val group = EquipmentKitGroup("Futsal", BigDecimal("60.00"), mutableSetOf(shirt), mutableMapOf(shirt.id!! to 2))
        whenever(kitGroupRepository.findAllWithItemsByName(listOf("Futsal"))).thenReturn(listOf(group))
        whenever(kitGroupRepository.save(any<EquipmentKitGroup>())).thenAnswer { it.arguments[0] }

        val result = service.updateKitGroup("Futsal", null, null, itemQuantities = mapOf(shirt.id!! to 1))

        assertEquals(emptyMap<UUID, Int>(), result.itemQuantities)
    }

    @Test
    fun `createKitGroup refuses a name already taken`() {
        whenever(kitGroupRepository.existsById("Futsal")).thenReturn(true)

        assertThrows(ConflictException::class.java) {
            service.createKitGroup("Futsal", BigDecimal("45.00"), emptyList())
        }
    }

    @Test
    fun `updateKitGroup updates the price and replaces the items`() {
        val oldItem = createItem("Old item", BigDecimal("10.00"))
        val group = EquipmentKitGroup("Futsal", BigDecimal("45.00"), mutableSetOf(oldItem))
        val newItem = createItem("New item", BigDecimal("20.00"), null)

        whenever(kitGroupRepository.findAllWithItemsByName(listOf("Futsal"))).thenReturn(listOf(group))
        whenever(kitGroupRepository.save(any<EquipmentKitGroup>())).thenAnswer { it.arguments[0] }
        whenever(equipmentItemRepository.findAllById(listOf(newItem.id!!))).thenReturn(listOf(newItem))

        val result = service.updateKitGroup("Futsal", BigDecimal("50.00"), listOf(newItem.id!!))

        assertEquals(BigDecimal("50.00"), result.price)
        assertEquals(setOf(newItem), result.items)
    }

    @Test
    fun `updateKitGroup with the same name does not rename the kit`() {
        val group = EquipmentKitGroup("Futsal", BigDecimal("45.00"))
        whenever(kitGroupRepository.findAllWithItemsByName(listOf("Futsal"))).thenReturn(listOf(group))
        whenever(kitGroupRepository.save(any<EquipmentKitGroup>())).thenAnswer { it.arguments[0] }

        service.updateKitGroup("Futsal", null, null, newName = " Futsal ")

        verify(kitGroupRepository, never()).rename(any(), any())
        verify(equipmentOrderRepository, never()).renameKit(any(), any())
    }

    @Test
    fun `updateKitGroup refuses to rename to a name already taken`() {
        val group = EquipmentKitGroup("Futsal", BigDecimal("45.00"))
        whenever(kitGroupRepository.findAllWithItemsByName(listOf("Futsal"))).thenReturn(listOf(group))
        whenever(kitGroupRepository.existsById("Voleibol")).thenReturn(true)

        assertThrows(ConflictException::class.java) {
            service.updateKitGroup("Futsal", null, null, newName = "Voleibol")
        }
        verify(kitGroupRepository, never()).rename(any(), any())
    }

    @Test
    fun `updateKitGroup refuses a blank new name`() {
        assertThrows(BadRequestException::class.java) {
            service.updateKitGroup("Futsal", null, null, newName = "  ")
        }
    }

    @Test
    fun `updateKitGroup throws when not found`() {
        whenever(kitGroupRepository.findAllWithItemsByName(listOf("Unknown"))).thenReturn(emptyList())

        assertThrows(NotFoundException::class.java) {
            service.updateKitGroup("Unknown", null, null)
        }
    }

    @Test
    fun `deleteKitGroup deletes the kit and leaves its items alone`() {
        val item = createItem("T-shirt", BigDecimal("25.00"))
        val group = EquipmentKitGroup("Futsal", BigDecimal("45.00"), mutableSetOf(item))
        whenever(kitGroupRepository.findAllWithItemsByName(listOf("Futsal"))).thenReturn(listOf(group))

        service.deleteKitGroup("Futsal")

        verify(kitGroupRepository).delete(group)
        assertEquals(true, item.active)
    }

    @Test
    fun `deleteKitGroup throws when not found`() {
        whenever(kitGroupRepository.findAllWithItemsByName(listOf("Unknown"))).thenReturn(emptyList())

        assertThrows(NotFoundException::class.java) {
            service.deleteKitGroup("Unknown")
        }
    }
}
