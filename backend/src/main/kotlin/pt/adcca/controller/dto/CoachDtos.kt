package pt.adcca.controller.dto

import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Size
import pt.adcca.error.Messages
import java.math.BigDecimal
import java.time.LocalDate

data class CreateCoachRequest(
    @field:NotBlank(message = Messages.NAME_REQUIRED)
    @field:Size(max = 255)
    val name: String,

    val birthDate: LocalDate? = null,
    val sports: List<String>? = null,

    @field:Size(max = 9)
    val phone: String? = null,

    val email: String? = null,

    @field:Size(max = 9)
    val nif: String? = null,

    @field:Size(max = 12)
    val cc: String? = null,

    val monthlyPayment: BigDecimal? = null,
)

data class UpdateCoachRequest(
    @field:NotBlank(message = "Nome é obrigatório")
    @field:Size(max = 255)
    val name: String,

    val birthDate: LocalDate? = null,
    val sports: List<String>? = null,

    @field:Size(max = 9)
    val phone: String? = null,

    val email: String? = null,

    @field:Size(max = 9)
    val nif: String? = null,

    @field:Size(max = 12)
    val cc: String? = null,

    val monthlyPayment: BigDecimal? = null,
)

data class CoachResponse(
    val id: String,
    val name: String,
    val birthDate: String?,
    val sports: List<String>,
    val phone: String?,
    val email: String?,
    val nif: String?,
    val cc: String?,
    val monthlyPayment: BigDecimal?,
    val hasAccount: Boolean = false,
    val documents: List<CoachDocumentResponse> = emptyList(),
    val photoUrl: String? = null,
)

data class CoachDocumentResponse(
    val id: String,
    val docType: String,
    val label: String,
    val fileName: String,
    val contentType: String,
    val downloadUrl: String?,
    val uploadedAt: String?,
)
