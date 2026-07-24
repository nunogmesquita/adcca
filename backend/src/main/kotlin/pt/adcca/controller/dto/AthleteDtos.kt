package pt.adcca.controller.dto

import com.fasterxml.jackson.annotation.JsonProperty
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.NotNull
import jakarta.validation.constraints.Past
import jakarta.validation.constraints.Pattern
import jakarta.validation.constraints.Positive
import jakarta.validation.constraints.Size
import java.time.LocalDate

// --- Athlete List Response (one row per athlete, deduplicated) ---

data class AthleteListResponse(
    val id: String,
    val name: String,
    val birthDate: String,
    val gender: String,
    val schoolYear: String?,
    val phone: String?,
    @get:JsonProperty("isCaldinhasStudent")
    val isCaldinhasStudent: Boolean,
    val parentName: String,
    val parentEmail: String,
    val enrollmentCount: Int,
    val activeSports: List<String>,
    val siblingCount: Int,
    val futsalLevel: String?,
    val totalMonthlyFee: Double?,
)

// --- Athlete Detail Response (full info + parent + enrollment history) ---

data class AthleteDetailResponse(
    val id: String,
    val name: String,
    val birthDate: String,
    val gender: String,
    val schoolYear: String?,
    val phone: String?,
    val nif: String?,
    val cc: String?,
    val ccValidity: String?,
    val niss: String?,
    val healthNumber: String?,
    val address: String?,
    val zipCode: String?,
    val city: String?,
    val height: Int?,
    val weight: Int?,
    @get:JsonProperty("isCaldinhasStudent")
    val isCaldinhasStudent: Boolean,
    val parent: AthleteParentResponse,
    val siblings: List<AthleteSiblingResponse>,
    val enrollmentHistory: List<AthleteEnrollmentHistoryEntry>,
    val documents: List<AthleteDocumentResponse>,
    val photoUrl: String?,
    val createdAt: String,
)

data class AthleteSiblingResponse(
    val id: String,
    val name: String,
    val birthDate: String,
    val gender: String,
    val schoolYear: String?,
)

data class AthleteParentResponse(
    val id: String,
    val name: String,
    val email: String,
    val phone: String?,
    val nif: String?,
    val cc: String?,
    val ccValidity: String?,
    val relation: String,
    val whatsAppConsent: Boolean,
)

data class AthleteEnrollmentHistoryEntry(
    val submissionId: String,
    val season: String,
    val selections: List<AthleteEnrollmentSelection>,
    val hasSibling: Boolean,
    val isCoachChild: Boolean,
    val createdAt: String,
)

data class AthleteEnrollmentSelection(
    val enrollmentId: String,
    val activityId: String,
    val sport: String,
    val level: String,
    val status: String,
)

data class AthleteDocumentResponse(
    val id: String,
    val docType: String,
    val label: String,
    val fileName: String,
    val contentType: String,
    val downloadUrl: String?,
    val uploadedAt: String?,
)

// --- Update Athlete Request ---

data class UpdateAthleteRequest(
    @field:NotBlank(message = "Nome do atleta é obrigatório")
    @field:Size(max = 255)
    val name: String,

    @field:NotNull(message = "Data de nascimento é obrigatória")
    @field:Past(message = "Data de nascimento deve ser no passado")
    var birthDate: LocalDate,

    @field:NotBlank(message = "Género é obrigatório")
    @field:Pattern(regexp = "^[MF]$", message = "Género deve ser M ou F")
    val gender: String,

    @field:Size(max = 50)
    val schoolYear: String? = null,

    @field:Size(max = 9)
    @field:Pattern(regexp = "^$|^[1-9]\\d{8}$", message = "NIF inválido")
    val nif: String? = null,

    @field:Size(max = 13)
    @field:Pattern(regexp = "^$|^\\d{8}\\s?[A-Z0-9]{4}$", message = "N.º CC inválido")
    val cc: String? = null,

    val ccValidity: LocalDate? = null,

    @field:Size(max = 11)
    @field:Pattern(regexp = "^$|^\\d{11}$", message = "NISS inválido")
    val niss: String? = null,

    @field:Size(max = 9)
    @field:Pattern(regexp = "^$|^\\d{9}$", message = "N.º de saúde inválido")
    val healthNumber: String? = null,

    @field:Size(max = 255)
    val address: String? = null,

    @field:Size(max = 10)
    @field:Pattern(regexp = "^$|^\\d{4}-\\d{3}$", message = "Código postal inválido")
    val zipCode: String? = null,

    @field:Size(max = 100)
    val city: String? = null,

    @field:Size(max = 9)
    @field:Pattern(regexp = "^$|^9\\d{8}$", message = "Contacto inválido")
    val phone: String? = null,

    @field:Positive(message = "Altura deve ser positiva")
    val height: Int? = null,

    @field:Positive(message = "Peso deve ser positivo")
    val weight: Int? = null,

    @JsonProperty("isCaldinhasStudent")
    val isCaldinhasStudent: Boolean = false,

    @field:jakarta.validation.Valid
    @field:NotNull(message = "Dados do encarregado de educação são obrigatórios")
    var parent: UpdateAthleteParentRequest,
)

data class UpdateAthleteParentRequest(
    @field:NotBlank(message = "Nome do encarregado é obrigatório")
    @field:Size(max = 255)
    val name: String,

    @field:NotBlank(message = "Email é obrigatório")
    @field:jakarta.validation.constraints.Email(message = "Email inválido")
    @field:Size(max = 255)
    val email: String,

    @field:Size(max = 9)
    @field:Pattern(regexp = "^$|^9\\d{8}$", message = "Contacto inválido")
    val phone: String? = null,

    @field:Size(max = 9)
    val nif: String? = null,

    @field:Size(max = 13)
    @field:Pattern(regexp = "^$|^\\d{8}\\s?[A-Z0-9]{4}$", message = "N.º CC inválido")
    val cc: String? = null,

    val ccValidity: LocalDate? = null,

    @field:NotBlank(message = "Grau de parentesco é obrigatório")
    @field:Pattern(
        regexp = "^(PAI|MAE|TUTOR|OUTRO)$",
        message = "Grau de parentesco inválido",
    )
    val relation: String,

    val whatsAppConsent: Boolean = false,
)
