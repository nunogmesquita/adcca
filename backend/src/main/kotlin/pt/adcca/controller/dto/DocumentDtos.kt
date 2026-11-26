package pt.adcca.controller.dto

import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.NotNull
import jakarta.validation.constraints.Pattern
import jakarta.validation.constraints.Positive
import jakarta.validation.constraints.Size
import java.time.LocalDate
import pt.adcca.error.Messages

data class RequestUploadUrlRequest(
    @field:NotBlank(message = Messages.DOCUMENT_ENTITY_TYPE_REQUIRED)
    // Every EntityType; the public endpoint narrows this further.
    @field:Pattern(
        regexp = "^(ATHLETE|PARENT|COACH|NEWS|EQUIPMENT_ITEM|EXERCISE|COACH_RESOURCE|FERIAS_EDITION)$",
        message = Messages.DOCUMENT_ENTITY_TYPE_INVALID,
    )
    val entityType: String,

    @field:NotBlank(message = Messages.DOCUMENT_ENTITY_ID_REQUIRED)
    val entityId: String,

    @field:NotBlank(message = Messages.DOCUMENT_TYPE_REQUIRED)
    // Every DocumentType; the public endpoint narrows this further.
    @field:Pattern(
        regexp = "^(PHOTO|CITIZEN_CARD|TPTD_CERTIFICATE|UEFA_LICENSE|CRIMINAL_RECORD|LINK_DECLARATION|" +
            "SBV_DIPLOMA|SECURITY_COURSE|PHYSIO_LICENCE|" +
            "NEWS_IMAGE|EQUIPMENT_IMAGE|EXERCISE_DIAGRAM|COACH_RESOURCE|FERIAS_POSTER)$",
        message = Messages.DOCUMENT_TYPE_INVALID,
    )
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

    // When replacing a document on the public enrollment form, the caller passes the id of the
    // document it is replacing. This proves ownership of that specific document, so an anonymous
    // caller cannot destroy an arbitrary document by guessing an entity id.
    val replaceDocumentId: String? = null,
)

data class UploadUrlResponse(
    val documentId: String,
    val uploadUrl: String,
    val expiresInSeconds: Long,
    /** Extra headers the PUT must send because they are signed in, such as the gallery's PENDING tag. */
    val headers: Map<String, String>? = null,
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

/** Optional body of an upload confirm. */
data class ConfirmUploadRequest(
    /** A new Cartão de Cidadão's expiry date; sets the owner's CC validity. */
    val ccValidity: LocalDate? = null,
)
