package pt.adcca.controller.dto

import com.fasterxml.jackson.annotation.JsonProperty
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.NotNull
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
    @field:jakarta.validation.Valid
    @field:jakarta.validation.constraints.NotNull(message = "Dados do atleta são obrigatórios")
    val athlete: AdminAthleteRequest,

    @field:jakarta.validation.Valid
    @field:jakarta.validation.constraints.NotNull(message = "Dados do encarregado de educação são obrigatórios")
    val parent: AdminParentRequest,

    @field:jakarta.validation.constraints.NotEmpty(message = "Deve selecionar pelo menos uma atividade")
    @field:jakarta.validation.Valid
    val selections: List<AdminEnrollmentSelectionRequest>,

    @field:jakarta.validation.constraints.NotNull(message = "Informação sobre irmãos é obrigatória")
    val hasSibling: Boolean,

    @field:jakarta.validation.constraints.NotNull(message = "Informação sobre filho de treinador é obrigatória")
    val isCoachChild: Boolean,

    val observations: String? = null,
)

data class UpdateAdminEnrollmentRequest(
    @field:jakarta.validation.Valid
    @field:jakarta.validation.constraints.NotNull(message = "Dados do atleta são obrigatórios")
    val athlete: AdminAthleteRequest,

    @field:jakarta.validation.Valid
    @field:jakarta.validation.constraints.NotNull(message = "Dados do encarregado de educação são obrigatórios")
    val parent: AdminParentRequest,

    @field:jakarta.validation.constraints.NotEmpty(message = "Deve selecionar pelo menos uma atividade")
    @field:jakarta.validation.Valid
    val selections: List<AdminEnrollmentSelectionRequest>,

    @field:jakarta.validation.constraints.NotNull(message = "Informação sobre irmãos é obrigatória")
    val hasSibling: Boolean,

    @field:jakarta.validation.constraints.NotNull(message = "Informação sobre filho de treinador é obrigatória")
    val isCoachChild: Boolean,

    val observations: String? = null,
)

data class AdminAthleteRequest(
    @field:jakarta.validation.constraints.NotBlank(message = "Nome do atleta é obrigatório")
    @field:jakarta.validation.constraints.Size(max = 255)
    val name: String,

    @field:jakarta.validation.constraints.NotNull(message = "Data de nascimento é obrigatória")
    @field:jakarta.validation.constraints.Past(message = "Data de nascimento deve ser no passado")
    val birthDate: java.time.LocalDate,

    @field:jakarta.validation.constraints.NotBlank(message = "Género é obrigatório")
    @field:jakarta.validation.constraints.Pattern(regexp = "^[MF]$", message = "Género deve ser M ou F")
    val gender: String,

    @field:jakarta.validation.constraints.Size(max = 50)
    val schoolYear: String? = null,

    @field:jakarta.validation.constraints.Size(max = 9)
    val nif: String? = null,

    @field:jakarta.validation.constraints.Size(max = 12)
    val cc: String? = null,

    @field:jakarta.validation.constraints.Size(max = 11)
    val niss: String? = null,

    @field:jakarta.validation.constraints.Size(max = 9)
    val healthNumber: String? = null,

    @field:jakarta.validation.constraints.Size(max = 255)
    val address: String? = null,

    @field:jakarta.validation.constraints.Size(max = 10)
    @field:jakarta.validation.constraints.Pattern(regexp = "^$|^\\d{4}-\\d{3}$", message = "Código postal inválido")
    val zipCode: String? = null,

    @field:jakarta.validation.constraints.Size(max = 100)
    val city: String? = null,

    @field:jakarta.validation.constraints.Size(max = 9)
    val phone: String? = null,

    @field:jakarta.validation.constraints.Positive(message = "Altura deve ser positiva")
    val height: Int? = null,

    @field:jakarta.validation.constraints.Positive(message = "Peso deve ser positivo")
    val weight: Int? = null,

    @JsonProperty("isCaldinhasStudent")
    val isCaldinhasStudent: Boolean = false,
)

data class AdminParentRequest(
    @field:jakarta.validation.constraints.NotBlank(message = "Nome do encarregado é obrigatório")
    @field:jakarta.validation.constraints.Size(max = 255)
    val name: String,

    @field:jakarta.validation.constraints.NotBlank(message = "Email é obrigatório")
    @field:jakarta.validation.constraints.Email(message = "Email inválido")
    @field:jakarta.validation.constraints.Size(max = 255)
    val email: String,

    @field:jakarta.validation.constraints.NotBlank(message = "Contacto é obrigatório")
    val phone: String,

    @field:jakarta.validation.constraints.Size(max = 9)
    val nif: String? = null,

    @field:jakarta.validation.constraints.Size(max = 12)
    val cc: String? = null,

    @field:jakarta.validation.constraints.NotBlank(message = "Grau de parentesco é obrigatório")
    @field:jakarta.validation.constraints.Pattern(
        regexp = "^(PAI|MAE|TUTOR|OUTRO)$",
        message = "Grau de parentesco inválido",
    )
    val relation: String,

    val whatsAppConsent: Boolean = false,
)

data class AdminEnrollmentSelectionRequest(
    @field:jakarta.validation.constraints.NotBlank(message = "Modalidade é obrigatória")
    val sport: String,

    @field:jakarta.validation.constraints.NotBlank(message = "Escalão é obrigatório")
    val levelGroup: String,
)

data class DeleteEnrollmentResponse(
    val deleted: Boolean,
    val message: String,
)
