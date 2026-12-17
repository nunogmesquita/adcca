package pt.adcca.service

import java.net.URI
import java.time.Duration
import java.time.Instant
import java.util.Optional
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.junit.jupiter.api.extension.ExtendWith
import org.mockito.InjectMocks
import org.mockito.Mock
import org.mockito.junit.jupiter.MockitoExtension
import org.mockito.kotlin.any
import org.mockito.kotlin.argThat
import org.mockito.kotlin.eq
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import pt.adcca.config.StorageProperties
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Document
import pt.adcca.model.enums.DocumentStatus
import pt.adcca.model.enums.DocumentType
import pt.adcca.model.enums.EntityType
import pt.adcca.repository.DocumentRepository

@ExtendWith(MockitoExtension::class)
class DocumentServiceTest {

    @Mock
    private lateinit var documentRepository: DocumentRepository

    @Mock
    private lateinit var storageService: StorageService

    @Mock
    private lateinit var storageProperties: StorageProperties

    @Mock
    private lateinit var eventPublisher: org.springframework.context.ApplicationEventPublisher

    @InjectMocks
    private lateinit var documentService: DocumentService

    @Test
    fun `requestUpload creates document and returns presigned URL`() {
        // Given
        val entityId = UUID.randomUUID()
        whenever(storageProperties.maxFileSizeBytes).thenReturn(10L * 1024 * 1024)
        whenever(storageProperties.presignedUploadExpiryMinutes).thenReturn(15L)
        whenever(documentRepository.findByEntityTypeAndEntityIdAndDocType(any(), any(), any()))
            .thenReturn(null)
        whenever(documentRepository.save(any<Document>())).thenAnswer { invocation ->
            val doc = invocation.getArgument<Document>(0)
            doc.id = UUID.randomUUID()
            doc
        }
        whenever(storageService.generatePresignedUploadUrl(any(), any(), any(), any<Duration>()))
            .thenReturn(URI("https://s3.example.com/upload").toURL())

        // When
        val result = documentService.requestUpload(
            entityType = EntityType.ATHLETE,
            entityId = entityId,
            docType = DocumentType.PHOTO,
            fileName = "photo.jpg",
            contentType = "image/jpeg",
            fileSize = 1024,
        )

        // Then
        assertNotNull(result.documentId)
        assertEquals("https://s3.example.com/upload", result.uploadUrl)
        assertEquals(900L, result.expiresInSeconds)
        verify(documentRepository).save(argThat<Document> {
            this.entityType == EntityType.ATHLETE &&
                this.docType == DocumentType.PHOTO &&
                this.status == DocumentStatus.PENDING
        })
    }

    @Test
    fun `the stored file extension follows the content type, not the file name`() {
        val entityId = UUID.randomUUID()
        whenever(storageProperties.maxFileSizeBytes).thenReturn(10L * 1024 * 1024)
        whenever(storageProperties.presignedUploadExpiryMinutes).thenReturn(15L)
        whenever(documentRepository.findByEntityTypeAndEntityIdAndDocType(any(), any(), any())).thenReturn(null)
        whenever(documentRepository.save(any<Document>())).thenAnswer { invocation ->
            invocation.getArgument<Document>(0).also { it.id = UUID.randomUUID() }
        }
        whenever(storageService.generatePresignedUploadUrl(any(), any(), any(), any<Duration>()))
            .thenReturn(URI("https://s3.example.com/upload").toURL())

        documentService.requestUpload(
            entityType = EntityType.ATHLETE,
            entityId = entityId,
            docType = DocumentType.CITIZEN_CARD,
            fileName = "cc.pdf/../../evil.html",
            contentType = "application/pdf",
            fileSize = 1024,
        )

        verify(storageService).generatePresignedUploadUrl(
            argThat { endsWith(".pdf") && !contains("..") },
            eq("application/pdf"),
            eq(1024L),
            any(),
        )
    }

    @Test
    fun `requestUpload rejects file exceeding max size`() {
        // Given
        whenever(storageProperties.maxFileSizeBytes).thenReturn(10L * 1024 * 1024)

        // When/Then
        assertThrows<BadRequestException> {
            documentService.requestUpload(
                entityType = EntityType.ATHLETE,
                entityId = UUID.randomUUID(),
                docType = DocumentType.PHOTO,
                fileName = "big.jpg",
                contentType = "image/jpeg",
                fileSize = 20L * 1024 * 1024,
            )
        }
    }

    @Test
    fun `requestUpload rejects non-image news upload`() {
        // Given
        whenever(storageProperties.maxFileSizeBytes).thenReturn(10L * 1024 * 1024)

        // When / Then
        assertThrows<BadRequestException> {
            documentService.requestUpload(
                entityType = EntityType.NEWS,
                entityId = UUID.randomUUID(),
                docType = DocumentType.NEWS_IMAGE,
                fileName = "article.pdf",
                contentType = "application/pdf",
                fileSize = 1024,
            )
        }
    }

    @Test
    fun `requestUpload removes existing PENDING doc for same slot`() {
        // Given
        val entityId = UUID.randomUUID()
        val existingPending = createDoc(entityId, DocumentStatus.PENDING)
        whenever(storageProperties.maxFileSizeBytes).thenReturn(10L * 1024 * 1024)
        whenever(storageProperties.presignedUploadExpiryMinutes).thenReturn(15L)
        whenever(documentRepository.findByEntityTypeAndEntityIdAndDocType(any(), any(), any()))
            .thenReturn(existingPending)
        whenever(documentRepository.save(any<Document>())).thenAnswer { invocation ->
            val doc = invocation.getArgument<Document>(0)
            doc.id = UUID.randomUUID()
            doc
        }
        whenever(storageService.generatePresignedUploadUrl(any(), any(), any(), any<Duration>()))
            .thenReturn(URI("https://s3.example.com/upload").toURL())

        // When
        documentService.requestUpload(
            entityType = EntityType.ATHLETE,
            entityId = entityId,
            docType = DocumentType.PHOTO,
            fileName = "new.jpg",
            contentType = "image/jpeg",
            fileSize = 1024,
        )

        // Then
        verify(documentRepository).delete(existingPending)
        verify(storageService, never()).deleteObject(any())
    }

    @Test
    fun `requestUpload removes existing ACTIVE doc and deletes S3 object`() {
        // Given
        val entityId = UUID.randomUUID()
        val existingActive = createDoc(entityId, DocumentStatus.ACTIVE)
        whenever(storageProperties.maxFileSizeBytes).thenReturn(10L * 1024 * 1024)
        whenever(storageProperties.presignedUploadExpiryMinutes).thenReturn(15L)
        whenever(documentRepository.findByEntityTypeAndEntityIdAndDocType(any(), any(), any()))
            .thenReturn(existingActive)
        whenever(documentRepository.save(any<Document>())).thenAnswer { invocation ->
            val doc = invocation.getArgument<Document>(0)
            doc.id = UUID.randomUUID()
            doc
        }
        whenever(storageService.generatePresignedUploadUrl(any(), any(), any(), any<Duration>()))
            .thenReturn(URI("https://s3.example.com/upload").toURL())

        // When
        documentService.requestUpload(
            entityType = EntityType.ATHLETE,
            entityId = entityId,
            docType = DocumentType.PHOTO,
            fileName = "new.jpg",
            contentType = "image/jpeg",
            fileSize = 1024,
        )

        // Then
        verify(storageService).deleteObject(existingActive.s3Key)
        verify(documentRepository).delete(existingActive)
    }

    @Test
    fun `requestUpload keeps existing NEWS image while a replacement is pending`() {
        // Given
        val entityId = UUID.randomUUID()
        whenever(storageProperties.maxFileSizeBytes).thenReturn(10L * 1024 * 1024)
        whenever(storageProperties.presignedUploadExpiryMinutes).thenReturn(15L)
        whenever(documentRepository.save(any<Document>())).thenAnswer { invocation ->
            invocation.getArgument<Document>(0).apply { id = UUID.randomUUID() }
        }
        whenever(storageService.generatePresignedUploadUrl(any(), any(), any(), any<Duration>()))
            .thenReturn(URI("https://s3.example.com/upload").toURL())

        // When
        documentService.requestUpload(
            entityType = EntityType.NEWS,
            entityId = entityId,
            docType = DocumentType.NEWS_IMAGE,
            fileName = "replacement.webp",
            contentType = "image/webp",
            fileSize = 1024,
        )

        // Then
        verify(documentRepository, never()).findByEntityTypeAndEntityIdAndDocType(any(), any(), any())
        verify(documentRepository, never()).delete(any<Document>())
        verify(storageService, never()).deleteObject(any())
    }

    @Test
    fun `public requestUpload rejects when an active document already exists`() {
        // Given
        val entityId = UUID.randomUUID()
        whenever(storageProperties.maxFileSizeBytes).thenReturn(10L * 1024 * 1024)
        whenever(documentRepository.findByEntityTypeAndEntityIdAndDocType(any(), any(), any()))
            .thenReturn(createDoc(entityId, DocumentStatus.ACTIVE))

        // When / Then — a public caller must not overwrite/destroy an existing document
        assertThrows<BadRequestException> {
            documentService.requestUpload(
                entityType = EntityType.ATHLETE,
                entityId = entityId,
                docType = DocumentType.PHOTO,
                fileName = "photo.jpg",
                contentType = "image/jpeg",
                fileSize = 1024,
                publicUpload = true,
            )
        }
        verify(storageService, never()).deleteObject(any())
        verify(documentRepository, never()).delete(any<Document>())
    }

    @Test
    fun `public requestUpload replaces existing ACTIVE doc when replaceDocumentId matches`() {
        // Given
        val entityId = UUID.randomUUID()
        val existingActive = createDoc(entityId, DocumentStatus.ACTIVE)
        existingActive.id = UUID.randomUUID()
        whenever(storageProperties.maxFileSizeBytes).thenReturn(10L * 1024 * 1024)
        whenever(storageProperties.presignedUploadExpiryMinutes).thenReturn(15L)
        whenever(documentRepository.findByEntityTypeAndEntityIdAndDocType(any(), any(), any()))
            .thenReturn(existingActive)
        whenever(documentRepository.save(any<Document>())).thenAnswer { invocation ->
            invocation.getArgument<Document>(0).apply { id = UUID.randomUUID() }
        }
        whenever(storageService.generatePresignedUploadUrl(any(), any(), any(), any<Duration>()))
            .thenReturn(URI("https://s3.example.com/upload").toURL())

        // When
        documentService.requestUpload(
            entityType = EntityType.ATHLETE,
            entityId = entityId,
            docType = DocumentType.PHOTO,
            fileName = "new.jpg",
            contentType = "image/jpeg",
            fileSize = 1024,
            publicUpload = true,
            replaceDocumentId = existingActive.id,
        )

        // Then — the owned document is deleted (S3 + DB) and a new PENDING document is created
        verify(storageService).deleteObject(existingActive.s3Key)
        verify(documentRepository).delete(existingActive)
        verify(documentRepository).save(argThat<Document> { this.status == DocumentStatus.PENDING })
    }

    @Test
    fun `public requestUpload rejects replace when replaceDocumentId does not match`() {
        // Given
        val entityId = UUID.randomUUID()
        val existingActive = createDoc(entityId, DocumentStatus.ACTIVE)
        existingActive.id = UUID.randomUUID()
        whenever(storageProperties.maxFileSizeBytes).thenReturn(10L * 1024 * 1024)
        whenever(documentRepository.findByEntityTypeAndEntityIdAndDocType(any(), any(), any()))
            .thenReturn(existingActive)

        // When / Then — a mismatched id must not be able to destroy someone else's document
        assertThrows<BadRequestException> {
            documentService.requestUpload(
                entityType = EntityType.ATHLETE,
                entityId = entityId,
                docType = DocumentType.PHOTO,
                fileName = "new.jpg",
                contentType = "image/jpeg",
                fileSize = 1024,
                publicUpload = true,
                replaceDocumentId = UUID.randomUUID(),
            )
        }
        verify(storageService, never()).deleteObject(any())
        verify(documentRepository, never()).delete(any<Document>())
    }

    @Test
    fun `requestUpload rejects an unsupported content type`() {
        // Given
        whenever(storageProperties.maxFileSizeBytes).thenReturn(10L * 1024 * 1024)

        // When / Then
        assertThrows<BadRequestException> {
            documentService.requestUpload(
                entityType = EntityType.ATHLETE,
                entityId = UUID.randomUUID(),
                docType = DocumentType.PHOTO,
                fileName = "evil.exe",
                contentType = "application/octet-stream",
                fileSize = 1024,
            )
        }
    }

    @Test
    fun `a coach resource is refused unless it is a PDF`() {
        whenever(storageProperties.maxResourceFileSizeBytes).thenReturn(25L * 1024 * 1024)

        assertThrows<BadRequestException> {
            documentService.requestUpload(
                entityType = EntityType.COACH_RESOURCE,
                entityId = UUID.randomUUID(),
                docType = DocumentType.COACH_RESOURCE,
                fileName = "manual.png",
                contentType = "image/png",
                fileSize = 1024,
            )
        }
    }

    @Test
    fun `a coach resource has its own size limit and keeps the coach's other uploads`() {
        val coachId = UUID.randomUUID()
        whenever(storageProperties.maxResourceFileSizeBytes).thenReturn(25L * 1024 * 1024)
        whenever(storageProperties.presignedUploadExpiryMinutes).thenReturn(15L)
        whenever(storageService.generatePresignedUploadUrl(any(), any(), any(), any()))
            .thenReturn(URI("https://s3.example/upload").toURL())

        val response = documentService.requestUpload(
            entityType = EntityType.COACH_RESOURCE,
            entityId = coachId,
            docType = DocumentType.COACH_RESOURCE,
            fileName = "manual.pdf",
            contentType = "application/pdf",
            fileSize = 20L * 1024 * 1024,
        )

        assertNotNull(response.documentId)
        verify(documentRepository, never()).findByEntityTypeAndEntityIdAndDocType(any(), any(), any())
    }

    @Test
    fun `a coach resource over its limit is refused`() {
        whenever(storageProperties.maxResourceFileSizeBytes).thenReturn(25L * 1024 * 1024)

        val error = assertThrows<BadRequestException> {
            documentService.requestUpload(
                entityType = EntityType.COACH_RESOURCE,
                entityId = UUID.randomUUID(),
                docType = DocumentType.COACH_RESOURCE,
                fileName = "manual.pdf",
                contentType = "application/pdf",
                fileSize = 26L * 1024 * 1024,
            )
        }
        assertEquals("Ficheiro excede o tamanho máximo de '25' MB", error.message)
    }

    @Test
    fun `requestUpload rejects an SVG news image`() {
        whenever(storageProperties.maxFileSizeBytes).thenReturn(10L * 1024 * 1024)

        assertThrows<BadRequestException> {
            documentService.requestUpload(
                entityType = EntityType.NEWS,
                entityId = UUID.randomUUID(),
                docType = DocumentType.NEWS_IMAGE,
                fileName = "logo.svg",
                contentType = "image/svg+xml",
                fileSize = 1024,
            )
        }
    }

    @Test
    fun `confirmUpload marks document as ACTIVE when object exists`() {
        // Given
        val docId = UUID.randomUUID()
        val doc = createDoc(UUID.randomUUID(), DocumentStatus.PENDING)
        doc.id = docId
        whenever(documentRepository.findById(docId)).thenReturn(Optional.of(doc))
        whenever(storageService.readStart(doc.s3Key, FileSignatures.HEAD_BYTES)).thenReturn(FileSamples.JPEG)
        whenever(documentRepository.save(any<Document>())).thenAnswer { it.getArgument<Document>(0) }
        whenever(storageProperties.presignedDownloadExpiryMinutes).thenReturn(15L)
        whenever(storageService.generatePresignedDownloadUrl(any(), any<Duration>()))
            .thenReturn(URI("https://s3.example.com/download").toURL())

        // When
        val result = documentService.confirmUpload(docId)

        // Then
        assertEquals(docId.toString(), result.id)
        assertNotNull(result.downloadUrl)
        verify(documentRepository).save(argThat<Document> { this.status == DocumentStatus.ACTIVE })
    }

    @Test
    fun `confirmUpload throws when object not in S3`() {
        // Given
        val docId = UUID.randomUUID()
        val doc = createDoc(UUID.randomUUID(), DocumentStatus.PENDING)
        doc.id = docId
        whenever(documentRepository.findById(docId)).thenReturn(Optional.of(doc))
        whenever(storageService.readStart(doc.s3Key, FileSignatures.HEAD_BYTES)).thenReturn(null)

        // When/Then
        assertThrows<BadRequestException> {
            documentService.confirmUpload(docId)
        }
    }

    @Test
    fun `confirmUpload refuses and removes a file whose bytes are not its declared type`() {
        // Given
        val docId = UUID.randomUUID()
        val doc = createDoc(UUID.randomUUID(), DocumentStatus.PENDING)
        doc.id = docId
        whenever(documentRepository.findById(docId)).thenReturn(Optional.of(doc))
        whenever(storageService.readStart(doc.s3Key, FileSignatures.HEAD_BYTES)).thenReturn(FileSamples.HTML)

        // When/Then
        val error = assertThrows<BadRequestException> { documentService.confirmUpload(docId) }
        assertEquals(Messages.DOCUMENT_CONTENT_MISMATCH, error.message)
        verify(storageService).deleteObject(doc.s3Key)
        verify(documentRepository, never()).save(any<Document>())
    }

    @Test
    fun `confirmUpload throws NotFoundException for unknown ID`() {
        // Given
        val docId = UUID.randomUUID()
        whenever(documentRepository.findById(docId)).thenReturn(Optional.empty())

        // When/Then
        assertThrows<NotFoundException> {
            documentService.confirmUpload(docId)
        }
    }

    @Test
    fun `validateNewsImage accepts active image owned by article`() {
        // Given
        val newsArticleId = UUID.randomUUID()
        val documentId = UUID.randomUUID()
        val document = Document(
            entityType = EntityType.NEWS,
            entityId = newsArticleId,
            docType = DocumentType.NEWS_IMAGE,
            fileName = "article.png",
            contentType = "image/png",
            s3Key = "documents/NEWS/$newsArticleId/NEWS_IMAGE/article.png",
            status = DocumentStatus.ACTIVE,
        )
        whenever(documentRepository.findById(documentId)).thenReturn(Optional.of(document))

        // When / Then
        documentService.validateNewsImage(documentId, newsArticleId)
    }

    @Test
    fun `validateNewsImage rejects image from another article`() {
        // Given
        val document = Document(
            entityType = EntityType.NEWS,
            entityId = UUID.randomUUID(),
            docType = DocumentType.NEWS_IMAGE,
            fileName = "article.png",
            contentType = "image/png",
            s3Key = "documents/NEWS/other/NEWS_IMAGE/article.png",
            status = DocumentStatus.ACTIVE,
        )
        whenever(documentRepository.findById(any())).thenReturn(Optional.of(document))

        // When / Then
        assertThrows<BadRequestException> {
            documentService.validateNewsImage(UUID.randomUUID(), UUID.randomUUID())
        }
    }

    @Test
    fun `validateEquipmentImage accepts active image owned by item`() {
        // Given
        val itemId = UUID.randomUUID()
        val documentId = UUID.randomUUID()
        val document = Document(
            entityType = EntityType.EQUIPMENT_ITEM,
            entityId = itemId,
            docType = DocumentType.EQUIPMENT_IMAGE,
            fileName = "shirt.jpg",
            contentType = "image/jpeg",
            s3Key = "documents/EQUIPMENT_ITEM/$itemId/EQUIPMENT_IMAGE/shirt.jpg",
            status = DocumentStatus.ACTIVE,
        )
        whenever(documentRepository.findById(documentId)).thenReturn(Optional.of(document))

        // When / Then
        documentService.validateEquipmentImage(documentId, itemId)
    }

    @Test
    fun `validateEquipmentImage rejects a pending upload`() {
        // Given
        val itemId = UUID.randomUUID()
        val document = Document(
            entityType = EntityType.EQUIPMENT_ITEM,
            entityId = itemId,
            docType = DocumentType.EQUIPMENT_IMAGE,
            fileName = "shirt.jpg",
            contentType = "image/jpeg",
            s3Key = "documents/EQUIPMENT_ITEM/$itemId/EQUIPMENT_IMAGE/shirt.jpg",
            status = DocumentStatus.PENDING,
        )
        whenever(documentRepository.findById(any())).thenReturn(Optional.of(document))

        // When / Then
        assertThrows<BadRequestException> {
            documentService.validateEquipmentImage(UUID.randomUUID(), itemId)
        }
    }

    @Test
    fun `getDocuments returns only ACTIVE documents`() {
        // Given
        val entityId = UUID.randomUUID()
        val active = createDoc(entityId, DocumentStatus.ACTIVE)
        active.id = UUID.randomUUID()
        active.uploadedAt = Instant.now()
        val pending = createDoc(entityId, DocumentStatus.PENDING)
        pending.id = UUID.randomUUID()
        whenever(documentRepository.findByEntityTypeAndEntityId(EntityType.ATHLETE, entityId))
            .thenReturn(listOf(active, pending))
        whenever(storageProperties.presignedDownloadExpiryMinutes).thenReturn(15L)
        whenever(storageService.generatePresignedDownloadUrl(any(), any<Duration>()))
            .thenReturn(URI("https://s3.example.com/dl").toURL())

        // When
        val results = documentService.getDocuments(EntityType.ATHLETE, entityId)

        // Then
        assertEquals(1, results.size)
        assertEquals(active.id.toString(), results[0].id)
    }

    @Test
    fun `getDownloadUrl throws for PENDING document`() {
        // Given
        val docId = UUID.randomUUID()
        val doc = createDoc(UUID.randomUUID(), DocumentStatus.PENDING)
        doc.id = docId
        whenever(documentRepository.findById(docId)).thenReturn(Optional.of(doc))

        // When/Then
        assertThrows<BadRequestException> {
            documentService.getDownloadUrl(docId)
        }
    }

    @Test
    fun `deleteDocument removes from S3 and DB`() {
        // Given
        val docId = UUID.randomUUID()
        val doc = createDoc(UUID.randomUUID(), DocumentStatus.ACTIVE)
        doc.id = docId
        whenever(documentRepository.findById(docId)).thenReturn(Optional.of(doc))

        // When
        documentService.deleteDocument(docId)

        // Then
        verify(storageService).deleteObject(doc.s3Key)
        verify(documentRepository).delete(doc)
    }

    @Test
    fun `deleteDocument throws NotFoundException for unknown ID`() {
        // Given
        val docId = UUID.randomUUID()
        whenever(documentRepository.findById(docId)).thenReturn(Optional.empty())

        // When/Then
        assertThrows<NotFoundException> {
            documentService.deleteDocument(docId)
        }
        verify(storageService, never()).deleteObject(any())
    }

    @Test
    fun `getPhotoUrls signs one photo per entity, the newest, with a single query`() {
        // Given
        val withTwo = UUID.randomUUID()
        val withPending = UUID.randomUUID()
        val without = UUID.randomUUID()
        val older = createDoc(withTwo, DocumentStatus.ACTIVE).apply { uploadedAt = Instant.parse("2026-01-01T00:00:00Z") }
        val newer = createDoc(withTwo, DocumentStatus.ACTIVE).apply { uploadedAt = Instant.parse("2026-06-01T00:00:00Z") }
        val pending = createDoc(withPending, DocumentStatus.PENDING)
        whenever(storageProperties.presignedDownloadExpiryMinutes).thenReturn(15L)
        whenever(
            documentRepository.findByEntityTypeAndEntityIdInAndDocType(
                EntityType.ATHLETE,
                listOf(withTwo, withPending, without),
                DocumentType.PHOTO,
            ),
        ).thenReturn(listOf(older, newer, pending))
        whenever(storageService.generatePresignedDownloadUrl(eq(newer.s3Key), any<Duration>()))
            .thenReturn(URI("https://s3.example.com/newer").toURL())

        // When
        val result = documentService.getPhotoUrls(EntityType.ATHLETE, listOf(withTwo, withPending, without))

        // Then
        assertEquals(mapOf(withTwo to "https://s3.example.com/newer"), result)
        verify(storageService, never()).generatePresignedDownloadUrl(eq(older.s3Key), any<Duration>())
    }

    @Test
    fun `getPhotoUrls does not query for an empty list`() {
        assertEquals(emptyMap<UUID, String>(), documentService.getPhotoUrls(EntityType.ATHLETE, emptyList()))
        verify(documentRepository, never()).findByEntityTypeAndEntityIdInAndDocType(any(), any(), any())
    }

    private fun createDoc(entityId: UUID, status: DocumentStatus): Document {
        return Document(
            entityType = EntityType.ATHLETE,
            entityId = entityId,
            docType = DocumentType.PHOTO,
            fileName = "test.jpg",
            contentType = "image/jpeg",
            fileSize = 1024,
            s3Key = "documents/ATHLETE/$entityId/PHOTO/${UUID.randomUUID()}.jpg",
            status = status,
        )
    }
}
