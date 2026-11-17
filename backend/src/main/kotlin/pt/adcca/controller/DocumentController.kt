package pt.adcca.controller

import jakarta.validation.Valid
import java.util.UUID
import org.springframework.http.HttpStatus
import org.springframework.security.core.context.SecurityContextHolder
import org.springframework.web.bind.annotation.DeleteMapping
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestHeader
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.ConfirmUploadRequest
import pt.adcca.controller.dto.DocumentResponse
import pt.adcca.controller.dto.RequestUploadUrlRequest
import pt.adcca.controller.dto.UploadUrlResponse
import pt.adcca.error.BadRequestException
import pt.adcca.error.ForbiddenException
import pt.adcca.error.Messages
import pt.adcca.model.enums.DocumentType
import pt.adcca.model.enums.EntityType
import pt.adcca.service.CitizenCardValidityService
import pt.adcca.service.DocumentService
import pt.adcca.service.UploadGrantService

@RestController
@RequestMapping("/api/v1")
class DocumentController(
    private val documentService: DocumentService,
    private val uploadGrantService: UploadGrantService,
    private val citizenCardValidityService: CitizenCardValidityService,
) {

    @PostMapping("/admin/documents/upload-url")
    fun requestUploadUrl(
        @Valid @RequestBody request: RequestUploadUrlRequest,
    ): UploadUrlResponse {
        return documentService.requestUpload(
            entityType = EntityType.valueOf(request.entityType),
            entityId = UUID.fromString(request.entityId),
            docType = DocumentType.valueOf(request.docType),
            fileName = request.fileName,
            contentType = request.contentType,
            fileSize = request.fileSize,
        )
    }

    /**
     * Upload URL for parent-submitted documents. Requires the X-Upload-Grant returned with the
     * enrollment, and only for the athletes/parents that grant lists.
     */
    @PostMapping("/documents/public-upload-url")
    fun requestPublicUploadUrl(
        @RequestHeader(UploadGrantService.HEADER, required = false) grant: String?,
        @Valid @RequestBody request: RequestUploadUrlRequest,
    ): UploadUrlResponse {
        val entityType = EntityType.valueOf(request.entityType)
        val entityId = UUID.fromString(request.entityId)
        val docType = DocumentType.valueOf(request.docType)
        if (entityType !in PUBLIC_ENTITY_TYPES || docType !in PUBLIC_DOCUMENT_TYPES) {
            throw ForbiddenException(Messages.UPLOAD_NOT_ALLOWED)
        }
        requireGranted(grant, entityId)
        return documentService.requestUpload(
            entityType = entityType,
            entityId = entityId,
            docType = docType,
            fileName = request.fileName,
            contentType = request.contentType,
            fileSize = request.fileSize,
            publicUpload = true,
            replaceDocumentId = request.replaceDocumentId?.let { UUID.fromString(it) },
        )
    }

    /**
     * Confirms an upload: admins for any document, parents for entities their grant lists. An admin
     * confirming a new Cartão de Cidadão sends its expiry date, which updates the owner's record;
     * the enrollment form collects that date in its own field, so a parent's date is ignored here.
     */
    @PostMapping("/documents/{id}/confirm")
    fun confirmUpload(
        @RequestHeader(UploadGrantService.HEADER, required = false) grant: String?,
        @PathVariable id: UUID,
        @RequestBody(required = false) request: ConfirmUploadRequest? = null,
    ): DocumentResponse {
        if (!callerIsAdmin()) {
            requireGranted(grant, documentService.entityIdOf(id))
            return documentService.confirmUpload(id)
        }
        return citizenCardValidityService.confirmUpload(id, request?.ccValidity)
    }

    /**
     * Lets a parent remove a document they submitted with the enrollment (the upload grant must
     * list its owner). Only the photo and citizen card the form collects can go this way.
     */
    @DeleteMapping("/documents/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun deletePublicDocument(
        @RequestHeader(UploadGrantService.HEADER, required = false) grant: String?,
        @PathVariable id: UUID,
    ) {
        requirePublicDocument(id)
        requireGranted(grant, documentService.entityIdOf(id))
        documentService.deleteDocument(id)
    }

    /**
     * Lets a parent open a photo or citizen card on the enrollment's upload step before deciding
     * whether to replace it. Same rule as removing one: the grant (issued only after the email was
     * verified) must list its owner. The link is short-lived.
     */
    @GetMapping("/documents/{id}/public-download-url")
    fun getPublicDownloadUrl(
        @RequestHeader(UploadGrantService.HEADER, required = false) grant: String?,
        @PathVariable id: UUID,
    ): Map<String, String> {
        requirePublicDocument(id)
        requireGranted(grant, documentService.entityIdOf(id))
        return mapOf("downloadUrl" to documentService.getDownloadUrl(id))
    }

    private fun requirePublicDocument(id: UUID) {
        if (documentService.entityTypeOf(id) !in PUBLIC_ENTITY_TYPES ||
            documentService.docTypeOf(id) !in PUBLIC_DOCUMENT_TYPES
        ) {
            throw ForbiddenException(Messages.UPLOAD_NOT_ALLOWED)
        }
    }

    private fun requireGranted(grant: String?, entityId: UUID) {
        val granted = uploadGrantService.entityIdsOrNull(grant) ?: emptySet()
        if (entityId !in granted) throw ForbiddenException(Messages.UPLOAD_NOT_ALLOWED)
    }

    private fun callerIsAdmin(): Boolean =
        SecurityContextHolder.getContext().authentication?.authorities
            ?.any { it.authority == "ROLE_ADMIN" } == true

    private companion object {
        val PUBLIC_ENTITY_TYPES = setOf(EntityType.ATHLETE, EntityType.PARENT)
        val ATTACHMENT_ENTITY_TYPES = setOf(EntityType.FINANCIAL_ENTRY, EntityType.INVOICE)

        /** What the enrollment form collects: a photo and the citizen card. */
        val PUBLIC_DOCUMENT_TYPES = setOf(DocumentType.PHOTO, DocumentType.CITIZEN_CARD)
    }

    @GetMapping("/admin/documents")
    fun getDocuments(
        @RequestParam entityType: String,
        @RequestParam entityId: String,
    ): List<DocumentResponse> {
        return documentService.getDocuments(
            entityType = EntityType.valueOf(entityType),
            entityId = UUID.fromString(entityId),
        )
    }

    @GetMapping("/admin/documents/{id}/download-url")
    fun getDownloadUrl(@PathVariable id: UUID): Map<String, String> {
        return mapOf("downloadUrl" to documentService.getDownloadUrl(id))
    }

    @DeleteMapping("/admin/documents/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun deleteDocument(@PathVariable id: UUID) {
        if (documentService.entityTypeOf(id) in ATTACHMENT_ENTITY_TYPES) {
            throw BadRequestException(Messages.ATTACHMENT_OWN_ENDPOINT)
        }
        documentService.deleteDocument(id)
    }
}
