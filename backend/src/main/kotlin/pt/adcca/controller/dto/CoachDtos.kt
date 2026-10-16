package pt.adcca.controller.dto

import jakarta.validation.constraints.Email
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Pattern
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

    @field:Pattern(regexp = "^$|^9\\d{8}$", message = Messages.PHONE_INVALID)
    override val phone: String? = null,

    @field:Email(message = Messages.COACH_EMAIL_INVALID)
    @field:Size(max = 255)
    override val email: String? = null,

    @field:Pattern(regexp = "^$|^[1-9]\\d{8}$", message = Messages.NIF_INVALID)
    override val nif: String? = null,

    @field:Pattern(regexp = "^$|^\\d{8}\\s?[A-Z0-9]{3}\\s?[A-Z0-9]$", message = Messages.CC_INVALID)
    override val cc: String? = null,

    override val monthlyPayment: BigDecimal? = null,
) : CoachFieldsRequest

data class UpdateCoachRequest(
    @field:NotBlank(message = Messages.NAME_REQUIRED)
    @field:Size(max = 255)
    override val name: String,

    override val birthDate: LocalDate? = null,
    override val sports: List<String>? = null,

    @field:Pattern(regexp = "^$|^9\\d{8}$", message = Messages.PHONE_INVALID)
    override val phone: String? = null,

    @field:Email(message = Messages.COACH_EMAIL_INVALID)
    @field:Size(max = 255)
    override val email: String? = null,

    @field:Pattern(regexp = "^$|^[1-9]\\d{8}$", message = Messages.NIF_INVALID)
    override val nif: String? = null,

    @field:Pattern(regexp = "^$|^\\d{8}\\s?[A-Z0-9]{3}\\s?[A-Z0-9]$", message = Messages.CC_INVALID)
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
