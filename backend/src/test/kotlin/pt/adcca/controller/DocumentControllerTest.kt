package pt.adcca.controller

import java.time.LocalDate
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.mockito.InjectMocks
import org.mockito.Mock
import org.mockito.junit.jupiter.MockitoExtension
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.verifyNoInteractions
import org.mockito.kotlin.whenever
import org.springframework.security.authentication.TestingAuthenticationToken
import org.springframework.security.core.context.SecurityContextHolder
import pt.adcca.controller.dto.ConfirmUploadRequest
import pt.adcca.controller.dto.DocumentResponse
import pt.adcca.controller.dto.RequestUploadUrlRequest
import pt.adcca.controller.dto.UploadUrlResponse
import pt.adcca.error.ForbiddenException
import pt.adcca.model.enums.DocumentType
import pt.adcca.model.enums.EntityType
import pt.adcca.service.CitizenCardValidityService
import pt.adcca.service.DocumentService
import pt.adcca.service.UploadGrantService

@ExtendWith(MockitoExtension::class)
class DocumentControllerTest {

    @Mock
    private lateinit var documentService: DocumentService

    @Mock
    private lateinit var uploadGrantService: UploadGrantService

    @Mock
    private lateinit var citizenCardValidityService: CitizenCardValidityService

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
                publicUpload = true,
            ),
        ).thenReturn(expected)
        whenever(uploadGrantService.entityIdsOrNull(GRANT)).thenReturn(setOf(athleteId))

        // When
        val result = controller.requestPublicUploadUrl(GRANT, request)

        // Then
        assertEquals(expected, result)
    }

    @Test
    fun `requestPublicUploadUrl refuses entities the grant does not cover`() {
        val request = RequestUploadUrlRequest(
            entityType = "PARENT",
            entityId = athleteId.toString(),
            docType = "CITIZEN_CARD",
            fileName = "cc.pdf",
            contentType = "application/pdf",
            fileSize = 2048,
        )
        whenever(uploadGrantService.entityIdsOrNull(GRANT)).thenReturn(setOf(UUID.randomUUID()))

        assertThrows(ForbiddenException::class.java) { controller.requestPublicUploadUrl(GRANT, request) }
        assertThrows(ForbiddenException::class.java) { controller.requestPublicUploadUrl(null, request) }
        verifyNoInteractions(documentService)
    }

    @Test
    fun `requestPublicUploadUrl refuses entity types other than athletes and parents`() {
        val request = RequestUploadUrlRequest(
            entityType = "COACH",
            entityId = athleteId.toString(),
            docType = "PHOTO",
            fileName = "p.jpg",
            contentType = "image/jpeg",
            fileSize = 2048,
        )

        assertThrows(ForbiddenException::class.java) { controller.requestPublicUploadUrl(GRANT, request) }
    }

    @Test
    fun `requestPublicUploadUrl refuses document types the enrollment form does not collect`() {
        val request = RequestUploadUrlRequest(
            entityType = "ATHLETE",
            entityId = athleteId.toString(),
            docType = "CRIMINAL_RECORD",
            fileName = "r.pdf",
            contentType = "application/pdf",
            fileSize = 2048,
        )

        assertThrows(ForbiddenException::class.java) { controller.requestPublicUploadUrl(GRANT, request) }
        verifyNoInteractions(documentService)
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
        whenever(documentService.entityIdOf(docId)).thenReturn(athleteId)
        whenever(uploadGrantService.entityIdsOrNull(GRANT)).thenReturn(setOf(athleteId))
        whenever(documentService.confirmUpload(docId)).thenReturn(expected)

        // When
        val result = controller.confirmUpload(GRANT, docId)

        // Then
        assertEquals(expected, result)
    }

    @Test
    fun `an admin confirming a new citizen card passes its expiry date on`() {
        val expiry = LocalDate.now().plusYears(5)
        SecurityContextHolder.getContext().authentication = TestingAuthenticationToken("admin", "x", "ROLE_ADMIN")
        try {
            controller.confirmUpload(null, docId, ConfirmUploadRequest(ccValidity = expiry))
        } finally {
            SecurityContextHolder.clearContext()
        }

        verify(citizenCardValidityService).confirmUpload(docId, expiry)
        verify(documentService, never()).confirmUpload(docId)
    }

    @Test
    fun `a parent's confirm ignores any expiry date`() {
        whenever(documentService.entityIdOf(docId)).thenReturn(athleteId)
        whenever(uploadGrantService.entityIdsOrNull(GRANT)).thenReturn(setOf(athleteId))

        controller.confirmUpload(GRANT, docId, ConfirmUploadRequest(ccValidity = LocalDate.now().plusYears(5)))

        verify(documentService).confirmUpload(docId)
        verifyNoInteractions(citizenCardValidityService)
    }

    @Test
    fun `deletePublicDocument removes a document the grant covers`() {
        whenever(documentService.entityTypeOf(docId)).thenReturn(EntityType.ATHLETE)
        whenever(documentService.docTypeOf(docId)).thenReturn(DocumentType.PHOTO)
        whenever(documentService.entityIdOf(docId)).thenReturn(athleteId)
        whenever(uploadGrantService.entityIdsOrNull(GRANT)).thenReturn(setOf(athleteId))

        controller.deletePublicDocument(GRANT, docId)

        verify(documentService).deleteDocument(docId)
    }

    @Test
    fun `deletePublicDocument refuses documents the grant does not cover`() {
        whenever(documentService.entityTypeOf(docId)).thenReturn(EntityType.ATHLETE)
        whenever(documentService.docTypeOf(docId)).thenReturn(DocumentType.PHOTO)
        whenever(documentService.entityIdOf(docId)).thenReturn(athleteId)
        whenever(uploadGrantService.entityIdsOrNull(GRANT)).thenReturn(setOf(UUID.randomUUID()))

        assertThrows(ForbiddenException::class.java) { controller.deletePublicDocument(GRANT, docId) }
        assertThrows(ForbiddenException::class.java) { controller.deletePublicDocument(null, docId) }
        verify(documentService, never()).deleteDocument(docId)
    }

    @Test
    fun `deletePublicDocument refuses document types the enrollment form does not collect`() {
        whenever(documentService.entityTypeOf(docId)).thenReturn(EntityType.ATHLETE)
        whenever(documentService.docTypeOf(docId)).thenReturn(DocumentType.CRIMINAL_RECORD)

        assertThrows(ForbiddenException::class.java) { controller.deletePublicDocument(GRANT, docId) }
        verify(documentService, never()).deleteDocument(docId)
    }

    @Test
    fun `a parent opens a photo or card the grant covers, and nothing else`() {
        whenever(documentService.entityTypeOf(docId)).thenReturn(EntityType.ATHLETE)
        whenever(documentService.docTypeOf(docId)).thenReturn(DocumentType.CITIZEN_CARD)
        whenever(documentService.entityIdOf(docId)).thenReturn(athleteId)
        whenever(documentService.getDownloadUrl(docId)).thenReturn("https://s3/cc.pdf?sig")
        whenever(uploadGrantService.entityIdsOrNull(GRANT)).thenReturn(setOf(athleteId))

        assertEquals(mapOf("downloadUrl" to "https://s3/cc.pdf?sig"), controller.getPublicDownloadUrl(GRANT, docId))

        whenever(uploadGrantService.entityIdsOrNull(GRANT)).thenReturn(setOf(UUID.randomUUID()))
        assertThrows(ForbiddenException::class.java) { controller.getPublicDownloadUrl(GRANT, docId) }
        assertThrows(ForbiddenException::class.java) { controller.getPublicDownloadUrl(null, docId) }

        whenever(documentService.docTypeOf(docId)).thenReturn(DocumentType.CRIMINAL_RECORD)
        assertThrows(ForbiddenException::class.java) { controller.getPublicDownloadUrl(GRANT, docId) }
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

    private companion object {
        const val GRANT = "grant"
    }
}
