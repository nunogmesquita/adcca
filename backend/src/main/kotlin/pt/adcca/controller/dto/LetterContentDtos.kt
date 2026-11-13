package pt.adcca.controller.dto

import jakarta.validation.Valid
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Size
import pt.adcca.model.LetterContent
import pt.adcca.model.LetterField
import pt.adcca.model.LetterFieldType

private const val MAX_SHORT = 300
private const val MAX_NAME = 200
private const val MAX_BODY = 200_000
private const val MAX_FIELDS = 50

data class LetterFieldDto(
    @field:NotBlank
    @field:Size(max = 60)
    val key: String,
    @field:Size(max = MAX_NAME)
    val label: String? = "",
    val type: LetterFieldType? = LetterFieldType.TEXT,
)

/**
 * What an ofício says; the same shape for templates and documents. Optional values are nullable
 * because the HTTP JSON mapper does not apply Kotlin default arguments.
 */
data class LetterContentDto(
    @field:Size(max = MAX_SHORT)
    val subject: String? = null,
    @field:Size(max = 2_000)
    val recipient: String? = null,
    @field:Size(max = MAX_BODY)
    val bodyHtml: String? = "",
    @field:Size(max = MAX_SHORT)
    val closing: String? = null,
    @field:Size(max = MAX_NAME)
    val signerName: String? = null,
    @field:Size(max = MAX_NAME)
    val signerRole: String? = null,
    val showRecipient: Boolean? = true,
    val showDate: Boolean? = true,
    val showSubject: Boolean? = true,
    val showClosing: Boolean? = true,
    val showSignature: Boolean? = true,
    @field:Valid
    @field:Size(max = MAX_FIELDS)
    val fields: List<LetterFieldDto>? = emptyList(),
)

fun LetterContentDto.toModel() = LetterContent(
    subject = subject?.trim()?.ifEmpty { null },
    recipient = recipient?.trim()?.ifEmpty { null },
    bodyHtml = bodyHtml.orEmpty(),
    closing = closing?.trim()?.ifEmpty { null },
    signerName = signerName?.trim()?.ifEmpty { null },
    signerRole = signerRole?.trim()?.ifEmpty { null },
    showRecipient = showRecipient ?: true,
    showDate = showDate ?: true,
    showSubject = showSubject ?: true,
    showClosing = showClosing ?: true,
    showSignature = showSignature ?: true,
    fields = fields.orEmpty().map {
        LetterField(it.key.trim(), it.label.orEmpty().trim(), it.type ?: LetterFieldType.TEXT)
    },
)

fun LetterContent.toDto() = LetterContentDto(
    subject = subject,
    recipient = recipient,
    bodyHtml = bodyHtml,
    closing = closing,
    signerName = signerName,
    signerRole = signerRole,
    showRecipient = showRecipient,
    showDate = showDate,
    showSubject = showSubject,
    showClosing = showClosing,
    showSignature = showSignature,
    fields = fields.map { LetterFieldDto(it.key, it.label, it.type) },
)
