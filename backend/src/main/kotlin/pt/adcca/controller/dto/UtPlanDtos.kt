package pt.adcca.controller.dto

import java.time.Instant
import java.util.UUID
import pt.adcca.model.ExerciseDetails

/** An exercise to put in a plan: the content as the coach left it, and the library exercise it came from. */
data class PlanExerciseRequest(
    val sourceExerciseId: UUID? = null,
    val sourceVersion: Int? = null,
    val content: ExerciseRequest? = null,
)

data class SavePlanRequest(
    /** The version the coach loaded; null when the session has no plan yet. */
    val version: Long? = null,
    val objectives: String? = null,
    val material: String? = null,
    val observations: String? = null,
    val exercises: List<PlanExerciseRequest>? = null,
)

data class SaveTemplateRequest(
    val name: String? = null,
    val objectives: String? = null,
    val material: String? = null,
    val exercises: List<PlanExerciseRequest>? = null,
)

data class ExerciseContentResponse(
    val name: String,
    val part: String,
    val form: String?,
    val space: String?,
    val players: Int?,
    val constraints: String?,
    val objectives: String?,
    val description: String?,
    val durationMinutes: Int?,
    val repetitions: Int?,
    val restSeconds: Int?,
    val diagramDocumentId: UUID?,
    val diagramUrl: String?,
    val details: ExerciseDetails,
)

data class PlanExerciseResponse(
    val sourceExerciseId: UUID?,
    val sourceVersion: Int?,
    val content: ExerciseContentResponse,
)

data class PlanResponse(
    /** False while the session has no plan; the rest is then empty. */
    val exists: Boolean,
    val version: Long?,
    val objectives: String?,
    val material: String?,
    val observations: String?,
    val exercises: List<PlanExerciseResponse>,
    val updatedByName: String?,
    val updatedAt: Instant?,
)

data class TemplateSummaryResponse(
    val id: UUID,
    val name: String,
    val exerciseCount: Int,
    val totalMinutes: Int,
    val authorName: String?,
    val authorId: UUID?,
)

data class TemplateResponse(
    val id: UUID,
    val name: String,
    val objectives: String?,
    val material: String?,
    val exercises: List<PlanExerciseResponse>,
    val authorName: String?,
    val authorId: UUID?,
)
