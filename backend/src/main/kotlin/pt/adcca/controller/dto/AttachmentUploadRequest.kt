package pt.adcca.controller.dto

import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.NotNull
import jakarta.validation.constraints.Positive
import jakarta.validation.constraints.Size
import pt.adcca.error.Messages

/** The file an admin is about to attach as the invoice of a payment. */
data class AttachmentUploadRequest(
    @field:NotBlank(message = Messages.NAME_REQUIRED)
    @field:Size(max = 255)
    val fileName: String,

    @field:NotBlank(message = Messages.DOCUMENT_CONTENT_TYPE_REQUIRED)
    val contentType: String,

    @field:NotNull(message = Messages.DOCUMENT_FILE_SIZE_REQUIRED)
    @field:Positive(message = Messages.DOCUMENT_FILE_SIZE_POSITIVE)
    val fileSize: Long,
)
