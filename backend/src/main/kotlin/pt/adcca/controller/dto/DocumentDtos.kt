package pt.adcca.controller.dto

import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.NotNull
import jakarta.validation.constraints.Pattern
import jakarta.validation.constraints.Positive
import jakarta.validation.constraints.Size
import pt.adcca.error.Messages

data class RequestUploadUrlRequest(
    @field:NotBlank(message = Messages.DOCUMENT_ENTITY_TYPE_REQUIRED)
    @field:Pattern(regexp = "^(ATHLETE|PARENT|COACH|NEWS)$", message = Messages.DOCUMENT_ENTITY_TYPE_INVALID)
    val entityType: String,

    @field:NotBlank(message = Messages.DOCUMENT_ENTITY_ID_REQUIRED)
    val entityId: String,

    @field:NotBlank(message = Messages.DOCUMENT_TYPE_REQUIRED)
    @field:Pattern(regexp = "^(PHOTO|CITIZEN_CARD|NEWS_IMAGE)$", message = Messages.DOCUMENT_TYPE_INVALID)
    val docType: String,

    @field:NotBlank(message = Messages.NAME_REQUIRED)
    @field:Size(max = 255)
    val fileName: String,

    @field:NotBlank(message = Messages.DOCUMENT_CONTENT_TYPE_REQUIRED)
    @field:Pattern(
        regexp = "^(image/jpeg|image/png|image/webp|application/pdf)$",
        message = Messages.DOCUMENT_CONTENT_TYPE_INVALID,
    )
    val contentType: String,

    @field:NotNull(message = Messages.DOCUMENT_FILE_SIZE_REQUIRED)
    @field:Positive(message = Messages.DOCUMENT_FILE_SIZE_POSITIVE)
    var fileSize: Long,
)

data class UploadUrlResponse(
    val documentId: String,
    val uploadUrl: String,
    val expiresInSeconds: Long,
)

data class DocumentResponse(
    val id: String,
    val entityType: String,
    val entityId: String,
    val docType: String,
    val fileName: String,
    val contentType: String,
    val fileSize: Long?,
    val downloadUrl: String?,
    val uploadedAt: String?,
)
