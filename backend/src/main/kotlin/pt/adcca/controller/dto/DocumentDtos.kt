package pt.adcca.controller.dto

import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.NotNull
import jakarta.validation.constraints.Pattern
import jakarta.validation.constraints.Positive
import jakarta.validation.constraints.Size

data class RequestUploadUrlRequest(
    @field:NotBlank(message = "Tipo de entidade é obrigatório")
    @field:Pattern(regexp = "^(ATHLETE|PARENT|COACH)$", message = "Tipo de entidade inválido")
    val entityType: String,

    @field:NotBlank(message = "ID da entidade é obrigatório")
    val entityId: String,

    @field:NotBlank(message = "Tipo de documento é obrigatório")
    @field:Pattern(regexp = "^(PHOTO|CITIZEN_CARD)$", message = "Tipo de documento inválido")
    val docType: String,

    @field:NotBlank(message = "Nome do ficheiro é obrigatório")
    @field:Size(max = 255)
    val fileName: String,

    @field:NotBlank(message = "Tipo de conteúdo é obrigatório")
    @field:Pattern(
        regexp = "^(image/jpeg|image/png|application/pdf)$",
        message = "Tipo de ficheiro não suportado",
    )
    val contentType: String,

    @field:NotNull(message = "Tamanho do ficheiro é obrigatório")
    @field:Positive(message = "Tamanho do ficheiro deve ser positivo")
    val fileSize: Long,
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
