package pt.adcca.controller.dto

import com.fasterxml.jackson.annotation.JsonProperty
import jakarta.validation.Valid
import jakarta.validation.constraints.Email
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.NotEmpty
import jakarta.validation.constraints.NotNull
import jakarta.validation.constraints.Past
import jakarta.validation.constraints.Pattern
import jakarta.validation.constraints.Positive
import jakarta.validation.constraints.Size
import java.math.BigDecimal
import java.time.LocalDate

data class CreateActivityRequest(
    @field:NotBlank(message = "Época é obrigatória")
    val season: String,

    @field:NotBlank(message = "Modalidade é obrigatória")
    val sport: String,

    @field:NotBlank(message = "Escalão é obrigatório")
    val levelId: String,

    @field:NotNull(message = "Horário é obrigatório")
    val schedule: List<ScheduleSlotRequest>,

    val coachId: String? = null,

    @field:NotNull(message = "Preço é obrigatório")
    @field:Positive(message = "Preço deve ser positivo")
    val price: BigDecimal,

    @field:NotBlank(message = "Local é obrigatório")
    val location: String,

    @field:NotBlank(message = "Programa é obrigatório")
    val program: String,

    val birthYears: List<Int> = emptyList(),
    val schoolYears: List<String> = emptyList(),
    val startDate: LocalDate? = null,

    @field:Size(max = 500)
    val note: String? = null,

    @field:Positive(message = "Valor do seguro deve ser positivo")
    val insuranceFee: BigDecimal? = null,

    @field:Positive(message = "Valor da inscrição anual deve ser positivo")
    val annualEnrollmentFee: BigDecimal? = null,
)

data class UpdateActivityRequest(
    @field:NotBlank(message = "Escalão é obrigatório")
    val levelId: String,

    @field:NotNull(message = "Horário é obrigatório")
    val schedule: List<ScheduleSlotRequest>,

    val coachId: String? = null,

    @field:NotNull(message = "Preço é obrigatório")
    @field:Positive(message = "Preço deve ser positivo")
    val price: BigDecimal,

    @field:NotBlank(message = "Local é obrigatório")
    val location: String,

    @field:NotBlank(message = "Programa é obrigatório")
    val program: String,

    val birthYears: List<Int> = emptyList(),
    val schoolYears: List<String> = emptyList(),
    val startDate: LocalDate? = null,

    @field:Size(max = 500)
    val note: String? = null,

    @field:Positive(message = "Valor do seguro deve ser positivo")
    val insuranceFee: BigDecimal? = null,

    @field:Positive(message = "Valor da inscrição anual deve ser positivo")
    val annualEnrollmentFee: BigDecimal? = null,
)

data class ScheduleSlotRequest(
    val weekday: String,
    val startTime: String,
    val endTime: String,
)

data class CreateSeasonRequest(
    @field:NotBlank(message = "Nome da época é obrigatório")
    val name: String,

    val copyFromSeason: String? = null,
    val activityIdsToCopy: List<String>? = null,
)

data class CreateLevelRequest(
    @field:NotBlank(message = "Modalidade é obrigatória")
    val sport: String,

    @field:NotBlank(message = "Nome do escalão é obrigatório")
    @field:Size(max = 100)
    val name: String,

    @field:NotBlank(message = "Chave de grupo é obrigatória")
    @field:Size(max = 50)
    val groupKey: String,

    val displayOrder: Int = 0,
)

data class SeasonResponse(
    val id: String,
    val name: String,
    val isActive: Boolean,
)

data class LevelResponse(
    val id: String,
    val sport: String,
    val sportKey: String,
    val name: String,
    val groupKey: String,
    val displayOrder: Int,
)

data class DeleteActivityResponse(
    val deleted: Boolean,
    val enrollmentCount: Int,
    val message: String,
)

data class EnrollmentSubmissionAdminResponse(
    val id: String,
    val athlete: AthleteAdminResponse,
    val parentName: String,
    val parentEmail: String,
    val season: String,
    val selections: List<EnrollmentSelectionAdmin>,
    val hasSibling: Boolean,
    val isCoachChild: Boolean,
    val createdAt: String,
)

data class AthleteAdminResponse(
    val id: String,
    val name: String,
    val birthDate: String,
    val gender: String,
    val schoolYear: String?,
    val phone: String?,
    val nif: String?,
    val cc: String?,
    val niss: String?,
    val healthNumber: String?,
    val address: String?,
    val zipCode: String?,
    val city: String?,
    val height: Int?,
    val weight: Int?,
    @get:JsonProperty("isCaldinhasStudent")
    val isCaldinhasStudent: Boolean,
)

data class EnrollmentSelectionAdmin(
    val enrollmentId: String,
    val sport: String,
    val sportKey: String,
    val levelGroup: String,
)

// --- Admin Enrollment CRUD DTOs ---

data class CreateAdminEnrollmentRequest(
    @field:Valid
    @field:NotNull(message = "Dados do atleta são obrigatórios")
    val athlete: AdminAthleteRequest,

    @field:Valid
    @field:NotNull(message = "Dados do encarregado de educação são obrigatórios")
    val parent: AdminParentRequest,

    @field:NotEmpty(message = "Deve selecionar pelo menos uma atividade")
    @field:Valid
    val selections: List<AdminEnrollmentSelectionRequest>,

    @field:NotNull(message = "Informação sobre irmãos é obrigatória")
    val hasSibling: Boolean,

    @field:NotNull(message = "Informação sobre filho de treinador é obrigatória")
    val isCoachChild: Boolean,

    val observations: String? = null,
)

data class UpdateAdminEnrollmentRequest(
    @field:Valid
    @field:NotNull(message = "Dados do atleta são obrigatórios")
    val athlete: AdminAthleteRequest,

    @field:Valid
    @field:NotNull(message = "Dados do encarregado de educação são obrigatórios")
    val parent: AdminParentRequest,

    @field:NotEmpty(message = "Deve selecionar pelo menos uma atividade")
    @field:Valid
    val selections: List<AdminEnrollmentSelectionRequest>,

    @field:NotNull(message = "Informação sobre irmãos é obrigatória")
    val hasSibling: Boolean,

    @field:NotNull(message = "Informação sobre filho de treinador é obrigatória")
    val isCoachChild: Boolean,

    val observations: String? = null,
)

data class AdminAthleteRequest(
    @field:NotBlank(message = "Nome do atleta é obrigatório")
    @field:Size(max = 255)
    val name: String,

    @field:NotNull(message = "Data de nascimento é obrigatória")
    @field:Past(message = "Data de nascimento deve ser no passado")
    val birthDate: LocalDate,

    @field:NotBlank(message = "Género é obrigatório")
    @field:Pattern(regexp = "^[MF]$", message = "Género deve ser M ou F")
    val gender: String,

    @field:Size(max = 50)
    val schoolYear: String? = null,

    @field:Size(max = 9)
    val nif: String? = null,

    @field:Size(max = 12)
    val cc: String? = null,

    @field:Size(max = 11)
    val niss: String? = null,

    @field:Size(max = 9)
    val healthNumber: String? = null,

    @field:Size(max = 255)
    val address: String? = null,

    @field:Size(max = 10)
    @field:Pattern(regexp = "^$|^\\d{4}-\\d{3}$", message = "Código postal inválido")
    val zipCode: String? = null,

    @field:Size(max = 100)
    val city: String? = null,

    @field:Size(max = 9)
    val phone: String? = null,

    @field:Positive(message = "Altura deve ser positiva")
    val height: Int? = null,

    @field:Positive(message = "Peso deve ser positivo")
    val weight: Int? = null,

    @JsonProperty("isCaldinhasStudent")
    val isCaldinhasStudent: Boolean = false,
)

data class AdminParentRequest(
    @field:NotBlank(message = "Nome do encarregado é obrigatório")
    @field:Size(max = 255)
    val name: String,

    @field:NotBlank(message = "Email é obrigatório")
    @field:Email(message = "Email inválido")
    @field:Size(max = 255)
    val email: String,

    @field:NotBlank(message = "Contacto é obrigatório")
    val phone: String,

    @field:Size(max = 9)
    val nif: String? = null,

    @field:Size(max = 12)
    val cc: String? = null,

    @field:NotBlank(message = "Grau de parentesco é obrigatório")
    @field:Pattern(
        regexp = "^(PAI|MAE|TUTOR|OUTRO)$",
        message = "Grau de parentesco inválido",
    )
    val relation: String,

    val whatsAppConsent: Boolean = false,
)

data class AdminEnrollmentSelectionRequest(
    @field:NotBlank(message = "Modalidade é obrigatória")
    val sport: String,

    @field:NotBlank(message = "Escalão é obrigatório")
    val levelGroup: String,
)

data class DeleteEnrollmentResponse(
    val deleted: Boolean,
    val message: String,
)

// --- Activity Enrolled Athletes ---

data class ActivityEnrolledAthleteResponse(
    val athleteId: String,
    val athleteName: String,
    val birthDate: String,
    val gender: String,
    val schoolYear: String?,
    val parentName: String,
    val enrollmentId: String,
    val enrollmentStatus: String,
)
