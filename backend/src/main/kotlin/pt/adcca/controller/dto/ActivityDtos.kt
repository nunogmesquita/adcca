package pt.adcca.controller.dto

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
    val isCaldinhasStudent: Boolean,
)

data class EnrollmentSelectionAdmin(
    val enrollmentId: String,
    val sport: String,
    val sportKey: String,
    val levelGroup: String,
    val assignedActivityCode: String?,
)
