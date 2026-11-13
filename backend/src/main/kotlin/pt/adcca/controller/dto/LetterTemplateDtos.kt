package pt.adcca.controller.dto

import jakarta.validation.Valid
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Size
import pt.adcca.error.Messages
import pt.adcca.model.LetterTemplate

data class LetterTemplateRequest(
    @field:NotBlank(message = Messages.LETTER_TEMPLATE_NAME_REQUIRED)
    @field:Size(max = 200)
    val name: String,
    @field:Size(max = 500)
    val description: String? = null,
    @field:Valid
    val content: LetterContentDto? = null,
)

data class LetterTemplateResponse(
    val id: String,
    val name: String,
    val description: String?,
    val content: LetterContentDto,
    val updatedAt: String?,
)

fun LetterTemplate.toResponse() = LetterTemplateResponse(
    id = id.toString(),
    name = name,
    description = description,
    content = content.toDto(),
    updatedAt = updatedAt?.toString(),
)
