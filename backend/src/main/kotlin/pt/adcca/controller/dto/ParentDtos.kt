package pt.adcca.controller.dto

import jakarta.validation.constraints.Email
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Pattern
import jakarta.validation.constraints.Size

data class ParentListResponse(
    val id: String,
    val name: String,
    val email: String,
    val phone: String?,
    val nif: String?,
    val cc: String?,
    val ccValidity: String?,
    val relation: String,
    val whatsAppConsent: Boolean,
    val athleteCount: Int,
    val athleteNames: List<String>,
    val totalMonthlyFee: Double?,
)

data class ParentDetailResponse(
    val id: String,
    val name: String,
    val email: String,
    val phone: String?,
    val nif: String?,
    val cc: String?,
    val ccValidity: String?,
    val relation: String,
    val whatsAppConsent: Boolean,
    val athletes: List<ParentAthleteResponse>,
    val documents: List<ParentDocumentResponse>,
    val createdAt: String,
)

data class ParentDocumentResponse(
    val id: String,
    val docType: String,
    val label: String,
    val fileName: String,
    val contentType: String,
    val downloadUrl: String?,
    val uploadedAt: String?,
)

data class ParentAthleteResponse(
    val id: String,
    val name: String,
    val birthDate: String,
    val gender: String,
    val schoolYear: String?,
    val activeSports: List<String>,
    val totalMonthlyFee: Double?,
    val hasAthleteOverride: Boolean = false,
    val enrollmentFees: List<ParentAthleteEnrollmentFeeResponse> = emptyList(),
)

data class ParentAthleteEnrollmentFeeResponse(
    val enrollmentId: String,
    val sport: String,
    val level: String,
    val basePrice: Double,
    val discounts: List<DiscountLineResponse>,
    val monthlyFee: Double,
    val isOverridden: Boolean,
    val overrideNote: String?,
)

data class CreateParentRequest(
    @field:NotBlank(message = "Nome é obrigatório")
    @field:Size(max = 255)
    val name: String,

    @field:NotBlank(message = "Email é obrigatório")
    @field:Email(message = "Email inválido")
    @field:Size(max = 255)
    val email: String,

    @field:Size(max = 9)
    @field:Pattern(regexp = "^$|^9\\d{8}$", message = "Contacto inválido")
    val phone: String? = null,

    @field:Size(max = 9)
    @field:Pattern(regexp = "^$|^[1-9]\\d{8}$", message = "NIF inválido")
    val nif: String? = null,

    @field:Size(max = 13)
    @field:Pattern(regexp = "^$|^\\d{8}\\s?[A-Z0-9]{4}$", message = "N.º CC inválido")
    val cc: String? = null,

    val ccValidity: java.time.LocalDate? = null,

    @field:NotBlank(message = "Grau de parentesco é obrigatório")
    @field:Pattern(
        regexp = "^(PAI|MAE|TUTOR|OUTRO)$",
        message = "Grau de parentesco inválido",
    )
    val relation: String,

    val whatsAppConsent: Boolean = false,
)

data class UpdateParentRequest(
    @field:NotBlank(message = "Nome é obrigatório")
    @field:Size(max = 255)
    val name: String,

    @field:NotBlank(message = "Email é obrigatório")
    @field:Email(message = "Email inválido")
    @field:Size(max = 255)
    val email: String,

    @field:Size(max = 9)
    @field:Pattern(regexp = "^$|^9\\d{8}$", message = "Contacto inválido")
    val phone: String? = null,

    @field:Size(max = 9)
    @field:Pattern(regexp = "^$|^[1-9]\\d{8}$", message = "NIF inválido")
    val nif: String? = null,

    @field:Size(max = 13)
    @field:Pattern(regexp = "^$|^\\d{8}\\s?[A-Z0-9]{4}$", message = "N.º CC inválido")
    val cc: String? = null,

    val ccValidity: java.time.LocalDate? = null,

    @field:NotBlank(message = "Grau de parentesco é obrigatório")
    @field:Pattern(
        regexp = "^(PAI|MAE|TUTOR|OUTRO)$",
        message = "Grau de parentesco inválido",
    )
    val relation: String,

    val whatsAppConsent: Boolean = false,
)
