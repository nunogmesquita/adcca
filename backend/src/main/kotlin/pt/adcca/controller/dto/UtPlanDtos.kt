package pt.adcca.controller.dto

import java.time.Instant
import java.util.UUID
import pt.adcca.model.DiagramFrame
import pt.adcca.model.ExerciseDetails
import pt.adcca.model.ExerciseMaterial
import pt.adcca.model.UtGoal
import pt.adcca.model.UtReview

/** An exercise to put in a plan: the content as the coach left it, and the library exercise it came from. */
data class PlanExerciseRequest(
    val sourceExerciseId: UUID? = null,
    val sourceVersion: Int? = null,
    val content: ExerciseRequest? = null,
    val notDone: Boolean? = null,
)

data class SavePlanRequest(
    /** The version the coach loaded; null when the session has no plan yet. */
    val version: Long? = null,
    val objectives: String? = null,
    val material: String? = null,
    val observations: String? = null,
    val exercises: List<PlanExerciseRequest>? = null,
    val goals: List<UtGoal>? = null,
    val physicalEmphasis: String? = null,
    val actualMinutes: Int? = null,
    val review: UtReview? = null,
    /** Null from an older page: the plan keeps what it had. */
    val splitGoalkeepers: Boolean? = null,
)

data class SaveTemplateRequest(
    val name: String? = null,
    val objectives: String? = null,
    val material: String? = null,
    val exercises: List<PlanExerciseRequest>? = null,
    /** The sport the template is for; futsal when left out. */
    val sport: String? = null,
)

data class ExerciseContentResponse(
    val name: String,
    val part: String,
    val form: String?,
    val space: String?,
    val players: Int?,
    val playersMax: Int?,
    val constraints: String?,
    val objectives: String?,
    val description: String?,
    val feedback: String?,
    val durationSeconds: Int?,
    val repetitions: Int?,
    val restSeconds: Int?,
    val diagramDocumentId: UUID?,
    val diagramUrl: String?,
    val details: ExerciseDetails,
    val materials: List<ExerciseMaterial> = emptyList(),
    val drawing: DiagramFrame? = null,
)

data class PlanExerciseResponse(
    val sourceExerciseId: UUID?,
    val sourceVersion: Int?,
    val content: ExerciseContentResponse,
    val notDone: Boolean = false,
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
    val goals: List<UtGoal> = emptyList(),
    val physicalEmphasis: String? = null,
    val actualMinutes: Int? = null,
    val review: UtReview = UtReview(),
    /** Whether the goalkeepers get their own lane; a new plan takes the team's last one. */
    val splitGoalkeepers: Boolean = true,
)

/** A planned training another one can start from. */
data class PlannedTrainingResponse(
    val eventId: UUID,
    val startsAt: Instant,
    val utNumber: Int?,
    val objectives: List<String>,
    val exerciseCount: Int,
    val totalMinutes: Int,
)

/** What a training gives another one that starts from it. */
data class PlanBaseResponse(
    val objectives: String?,
    val material: String?,
    val goals: List<UtGoal>,
    val exercises: List<PlanExerciseResponse>,
)

data class TemplateSummaryResponse(
    val id: UUID,
    val name: String,
    val exerciseCount: Int,
    val totalMinutes: Int,
    val authorName: String?,
    val authorId: UUID?,
    val sport: String = "Futsal",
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
