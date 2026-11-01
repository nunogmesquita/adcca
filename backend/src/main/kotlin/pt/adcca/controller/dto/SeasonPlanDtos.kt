package pt.adcca.controller.dto

import jakarta.validation.constraints.Size
import java.time.LocalDate
import java.util.UUID
import pt.adcca.model.UtGoal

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

/** What a week's sheet shows of one training, summarised from its plan. */
data class WeekSessionResponse(
    val eventId: UUID,
    val goals: List<UtGoal>,
    /** Exercise names by part of the session. */
    val parts: Map<String, List<String>>,
    /** Planned RPE times minutes; null until both are filled in. */
    val plannedLoad: Int?,
)

data class WeekPlanResponse(
    val weekStart: LocalDate,
    val objectives: List<String>,
    val lastGameNotes: String?,
    val opponentNotes: String?,
    val sessions: List<WeekSessionResponse>,
)

data class SaveWeekPlanRequest(
    @field:Size(max = 6)
    val objectives: List<String>? = null,
    @field:Size(max = 2000)
    val lastGameNotes: String? = null,
    @field:Size(max = 2000)
    val opponentNotes: String? = null,
)

data class GameLogisticsRequest(
    @field:Size(max = 160)
    val travel: String? = null,
    val trainsOnDay: Boolean? = null,
    @field:Size(max = 160)
    val meal: String? = null,
    @field:Size(max = 20)
    val plannedTactic: String? = null,
)
