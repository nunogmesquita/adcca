package pt.adcca.controller.dto

import jakarta.validation.Valid
import jakarta.validation.constraints.NotNull
import jakarta.validation.constraints.Size
import java.time.LocalDate
import java.util.UUID
import pt.adcca.model.Letter
import pt.adcca.service.letters.LetterPlaceholders

private const val MAX_VALUES = 50

data class CreateLetterRequest(
    /** Null for a blank document. */
    val templateId: UUID? = null,
)

data class UpdateLetterRequest(
    @field:NotNull
    val date: LocalDate?,
    @field:Valid
    val content: LetterContentDto? = null,
    @field:Size(max = MAX_VALUES)
    val fieldValues: Map<String, String>? = null,
)

data class LetterSummaryResponse(
    val id: String,
    /** The subject with its blanks filled. */
    val subject: String?,
    /** The recipient's first line. */
    val recipient: String?,
    val date: LocalDate,
    val status: String,
    val templateName: String?,
    val updatedAt: String?,
)

data class LetterResponse(
    val id: String,
    val date: LocalDate,
    val status: String,
    val issuedAt: String?,
    val templateId: String?,
    val templateName: String?,
    val content: LetterContentDto,
    val fieldValues: Map<String, String>,
    val updatedAt: String?,
)

fun Letter.toSummary() = LetterSummaryResponse(
    id = id.toString(),
    subject = LetterPlaceholders.fillText(content.subject, content.fields, fieldValues),
    recipient = LetterPlaceholders.fillText(content.recipient, content.fields, fieldValues)
        ?.lineSequence()?.firstOrNull { it.isNotBlank() }?.trim(),
    date = date,
    status = status.name,
    templateName = template?.name,
    updatedAt = updatedAt?.toString(),
)

fun Letter.toResponse() = LetterResponse(
    id = id.toString(),
    date = date,
    status = status.name,
    issuedAt = issuedAt?.toString(),
    templateId = template?.id?.toString(),
    templateName = template?.name,
    content = content.toDto(),
    fieldValues = fieldValues,
    updatedAt = updatedAt?.toString(),
)
