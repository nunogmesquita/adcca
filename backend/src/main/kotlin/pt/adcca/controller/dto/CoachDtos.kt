package pt.adcca.controller.dto

import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Size
import java.math.BigDecimal
import java.time.LocalDate
import pt.adcca.error.Messages

data class CreateCoachRequest(
    @field:NotBlank(message = Messages.NAME_REQUIRED)
    @field:Size(max = 255)
    override val name: String,

    override val birthDate: LocalDate? = null,
    override val sports: List<String>? = null,

    @field:Size(max = 9)
    override val phone: String? = null,

    override val email: String? = null,

    @field:Size(max = 9)
    override val nif: String? = null,

    @field:Size(max = 12)
    override val cc: String? = null,

    override val monthlyPayment: BigDecimal? = null,
) : CoachFieldsRequest

data class UpdateCoachRequest(
    @field:NotBlank(message = "Nome é obrigatório")
    @field:Size(max = 255)
    override val name: String,

    override val birthDate: LocalDate? = null,
    override val sports: List<String>? = null,

    @field:Size(max = 9)
    override val phone: String? = null,

    override val email: String? = null,

    @field:Size(max = 9)
    override val nif: String? = null,

    @field:Size(max = 12)
    override val cc: String? = null,

    override val monthlyPayment: BigDecimal? = null,
) : CoachFieldsRequest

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
