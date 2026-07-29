package pt.adcca.controller

import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.mockito.InjectMocks
import org.mockito.Mock
import org.mockito.junit.jupiter.MockitoExtension
import org.mockito.kotlin.any
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import pt.adcca.controller.dto.DocumentResponse
import pt.adcca.controller.dto.RequestUploadUrlRequest
import pt.adcca.controller.dto.UploadUrlResponse
import pt.adcca.model.enums.DocumentType
import pt.adcca.model.enums.EntityType
import pt.adcca.service.DocumentService
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotNull

@ExtendWith(MockitoExtension::class)
class DocumentControllerTest {

    @Mock
    private lateinit var documentService: DocumentService

    @InjectMocks
    private lateinit var controller: DocumentController

    private val athleteId = UUID.randomUUID()
    private val docId = UUID.randomUUID()

    @Test
    fun `requestUploadUrl delegates to service`() {
        // Given
        val request = RequestUploadUrlRequest(
            entityType = "ATHLETE",
            entityId = athleteId.toString(),
            docType = "PHOTO",
            fileName = "photo.jpg",
            contentType = "image/jpeg",
            fileSize = 1024,
        )
        val expected = UploadUrlResponse(
            documentId = docId.toString(),
            uploadUrl = "https://s3.example.com/upload",
            expiresInSeconds = 900,
        )
        whenever(
            documentService.requestUpload(
                entityType = EntityType.ATHLETE,
                entityId = athleteId,
                docType = DocumentType.PHOTO,
                fileName = "photo.jpg",
                contentType = "image/jpeg",
                fileSize = 1024,
            ),
        ).thenReturn(expected)

        // When
        val result = controller.requestUploadUrl(request)

        // Then
        assertEquals(expected, result)
    }

    @Test
    fun `requestPublicUploadUrl delegates to service`() {
        // Given
        val request = RequestUploadUrlRequest(
            entityType = "PARENT",
            entityId = athleteId.toString(),
            docType = "CITIZEN_CARD",
            fileName = "cc.pdf",
            contentType = "application/pdf",
            fileSize = 2048,
        )
        val expected = UploadUrlResponse(
            documentId = docId.toString(),
            uploadUrl = "https://s3.example.com/upload",
            expiresInSeconds = 900,
        )
        whenever(
            documentService.requestUpload(
                entityType = EntityType.PARENT,
                entityId = athleteId,
                docType = DocumentType.CITIZEN_CARD,
                fileName = "cc.pdf",
                contentType = "application/pdf",
                fileSize = 2048,
            ),
        ).thenReturn(expected)

        // When
        val result = controller.requestPublicUploadUrl(request)

        // Then
        assertEquals(expected, result)
    }

    @Test
    fun `confirmUpload delegates to service`() {
        // Given
        val expected = DocumentResponse(
            id = docId.toString(),
            entityType = "ATHLETE",
            entityId = athleteId.toString(),
            docType = "PHOTO",
            fileName = "photo.jpg",
            contentType = "image/jpeg",
            fileSize = 1024,
            downloadUrl = "https://s3.example.com/dl",
            uploadedAt = "2024-01-01T10:00:00Z",
        )
        whenever(documentService.confirmUpload(docId)).thenReturn(expected)

        // When
        val result = controller.confirmUpload(docId)

        // Then
        assertEquals(expected, result)
    }

    @Test
    fun `getDocuments delegates to service`() {
        // Given
        val docs = listOf(
            DocumentResponse(
                id = docId.toString(),
                entityType = "ATHLETE",
                entityId = athleteId.toString(),
                docType = "PHOTO",
                fileName = "photo.jpg",
                contentType = "image/jpeg",
                fileSize = 1024,
                downloadUrl = "https://s3.example.com/dl",
                uploadedAt = "2024-01-01T10:00:00Z",
            ),
        )
        whenever(documentService.getDocuments(EntityType.ATHLETE, athleteId)).thenReturn(docs)

        // When
        val result = controller.getDocuments("ATHLETE", athleteId.toString())

        // Then
        assertEquals(1, result.size)
        assertEquals(docId.toString(), result[0].id)
    }

    @Test
    fun `getDownloadUrl returns URL map`() {
        // Given
        whenever(documentService.getDownloadUrl(docId)).thenReturn("https://s3.example.com/dl")

        // When
        val result = controller.getDownloadUrl(docId)

        // Then
        assertEquals("https://s3.example.com/dl", result["downloadUrl"])
    }

    @Test
    fun `deleteDocument delegates to service`() {
        // When
        controller.deleteDocument(docId)

        // Then
        verify(documentService).deleteDocument(docId)
    }
}
