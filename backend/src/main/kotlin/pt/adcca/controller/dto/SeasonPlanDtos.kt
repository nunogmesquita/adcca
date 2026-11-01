package pt.adcca.controller.dto

import jakarta.validation.constraints.Size
import java.time.LocalDate
import java.util.UUID

data class TrainingBlockResponse(
    val id: UUID,
    val name: String,
    val startsOn: LocalDate,
    val endsOn: LocalDate,
    val principles: List<String>,
    val objectives: List<String>,
)

data class TrainingBlockRequest(
    @field:Size(max = 120)
    val name: String? = null,
    val startsOn: LocalDate? = null,
    val endsOn: LocalDate? = null,
    val principles: List<String>? = null,
    @field:Size(max = 12)
    val objectives: List<String>? = null,
)

data class SeasonPlanResponse(
    val competitiveStart: LocalDate?,
    val competitiveEnd: LocalDate?,
    val objectives: String?,
    val questions: String?,
    val blocks: List<TrainingBlockResponse>,
)

data class SaveSeasonPlanRequest(
    val competitiveStart: LocalDate? = null,
    val competitiveEnd: LocalDate? = null,
    @field:Size(max = 4000)
    val objectives: String? = null,
    @field:Size(max = 4000)
    val questions: String? = null,
)
