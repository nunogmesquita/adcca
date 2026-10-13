package pt.adcca.service

import java.math.BigDecimal
import java.util.Optional
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.mockito.Mock
import org.mockito.junit.jupiter.MockitoExtension
import org.mockito.kotlin.any
import org.mockito.kotlin.argumentCaptor
import org.mockito.kotlin.eq
import org.mockito.kotlin.never
import org.mockito.kotlin.times
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import org.springframework.dao.DataIntegrityViolationException
import org.springframework.transaction.support.TransactionOperations
import pt.adcca.model.Document
import pt.adcca.model.EquipmentItem
import pt.adcca.model.enums.DocumentStatus
import pt.adcca.model.enums.DocumentType
import pt.adcca.model.enums.EntityType
import pt.adcca.repository.DocumentRepository
import pt.adcca.repository.EquipmentItemRepository

@ExtendWith(MockitoExtension::class)
class EquipmentImageBackfillTest {

    @Mock
    private lateinit var equipmentItemRepository: EquipmentItemRepository

    @Mock
    private lateinit var documentRepository: DocumentRepository

    @Mock
    private lateinit var storageService: StorageService

    private lateinit var backfill: EquipmentImageBackfill

    @BeforeEach
    fun setUp() {
        backfill = EquipmentImageBackfill(
            equipmentItemRepository,
            documentRepository,
            storageService,
            TransactionOperations.withoutTransaction(),
        )
    }

    private fun item(imageUrl: String?, imageDocumentId: UUID? = null) = EquipmentItem(
        name = "Item",
        category = "Extra",
        price = BigDecimal("10.00"),
        imageUrl = imageUrl,
        imageDocumentId = imageDocumentId,
    ).also { it.id = UUID.randomUUID() }

    private fun stubItems(vararg items: EquipmentItem) {
        whenever(equipmentItemRepository.findAll()).thenReturn(items.toList())
        items.forEach { whenever(equipmentItemRepository.findById(it.id!!)).thenReturn(Optional.of(it)) }
    }

    @Test
    fun `uploads a seed image and links it as an active document`() {
        val seeded = item("/images/equipments/meias_azuis.jpg")
        stubItems(seeded)
        val documentId = UUID.randomUUID()
        whenever(documentRepository.save(any<Document>())).thenAnswer {
            (it.arguments[0] as Document).also { doc -> doc.id = documentId }
        }

        backfill.run()

        val key = argumentCaptor<String>()
        val content = argumentCaptor<ByteArray>()
        verify(storageService).putObject(key.capture(), eq("image/jpeg"), content.capture())
        assertTrue(key.firstValue.startsWith("documents/EQUIPMENT_ITEM/${seeded.id}/EQUIPMENT_IMAGE/"))
        assertTrue(key.firstValue.endsWith(".jpg"))
        assertTrue(content.firstValue.isNotEmpty())

        val saved = argumentCaptor<Document>()
        verify(documentRepository).save(saved.capture())
        with(saved.firstValue) {
            assertEquals(EntityType.EQUIPMENT_ITEM, entityType)
            assertEquals(seeded.id, entityId)
            assertEquals(DocumentType.EQUIPMENT_IMAGE, docType)
            assertEquals(DocumentStatus.ACTIVE, status)
            assertEquals(key.firstValue, s3Key)
            assertEquals("meias_azuis.jpg", fileName)
        }
        assertEquals(documentId, seeded.imageDocumentId)
        assertNull(seeded.imageUrl)
    }

    @Test
    fun `uses the png content type for png seeds`() {
        stubItems(item("/images/equipments/mochila_grande.png"))
        whenever(documentRepository.save(any<Document>())).thenAnswer { it.arguments[0] }

        backfill.run()

        verify(storageService).putObject(any(), eq("image/png"), any())
    }

    @Test
    fun `clears image urls that are not seed paths without uploading`() {
        val stale = item("https://bucket.s3.amazonaws.com/documents/x.jpg?X-Amz-Signature=abc")
        stubItems(stale)

        backfill.run()

        assertNull(stale.imageUrl)
        verify(storageService, never()).putObject(any(), any(), any())
        verify(documentRepository, never()).save(any<Document>())
    }

    @Test
    fun `skips items that are already migrated or have no image`() {
        whenever(equipmentItemRepository.findAll())
            .thenReturn(listOf(item(null), item(null, imageDocumentId = UUID.randomUUID())))

        backfill.run()

        verify(storageService, never()).putObject(any(), any(), any())
    }

    @Test
    fun `leaves the item untouched when its seed file is missing`() {
        val missing = item("/images/equipments/does_not_exist.jpg")
        whenever(equipmentItemRepository.findAll()).thenReturn(listOf(missing))

        backfill.run()

        assertEquals("/images/equipments/does_not_exist.jpg", missing.imageUrl)
        verify(storageService, never()).putObject(any(), any(), any())
    }

    @Test
    fun `deletes the uploaded object and carries on when linking fails`() {
        val failing = item("/images/equipments/meias_azuis.jpg")
        val next = item("/images/equipments/meias_brancas.jpg")
        stubItems(failing, next)
        whenever(documentRepository.save(any<Document>()))
            .thenThrow(DataIntegrityViolationException("uq_documents_non_news_image_slot"))
            .thenAnswer { it.arguments[0] }

        backfill.run()

        val keys = argumentCaptor<String>()
        verify(storageService, times(2)).putObject(keys.capture(), any(), any())
        verify(storageService).deleteObject(keys.firstValue)
        assertEquals("/images/equipments/meias_azuis.jpg", failing.imageUrl)
        assertNull(next.imageUrl)
    }
}
