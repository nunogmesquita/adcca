package pt.adcca.controller

import jakarta.validation.Valid
import java.util.UUID
import org.springframework.http.HttpStatus
import org.springframework.web.bind.annotation.DeleteMapping
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.DocumentResponse
import pt.adcca.controller.dto.RequestUploadUrlRequest
import pt.adcca.controller.dto.UploadUrlResponse
import pt.adcca.model.enums.DocumentType
import pt.adcca.model.enums.EntityType
import pt.adcca.service.DocumentService

@RestController
@RequestMapping("/api/v1")
class DocumentController(
    private val documentService: DocumentService,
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

    @PostMapping("/documents/public-upload-url")
    fun requestPublicUploadUrl(
        @Valid @RequestBody request: RequestUploadUrlRequest,
    ): UploadUrlResponse {
        return documentService.requestUpload(
            entityType = EntityType.valueOf(request.entityType),
            entityId = UUID.fromString(request.entityId),
            docType = DocumentType.valueOf(request.docType),
            fileName = request.fileName,
            contentType = request.contentType,
            fileSize = request.fileSize,
            publicUpload = true,
            replaceDocumentId = request.replaceDocumentId?.let { UUID.fromString(it) },
        )
    }

    @PostMapping("/documents/{id}/confirm")
    fun confirmUpload(@PathVariable id: UUID): DocumentResponse {
        return documentService.confirmUpload(id)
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
        documentService.deleteDocument(id)
    }
}
