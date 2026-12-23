package pt.adcca.controller.dto

import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Pattern
import jakarta.validation.constraints.Positive
import jakarta.validation.constraints.Size
import java.time.Instant
import java.util.UUID
import pt.adcca.model.DiagramFrame
import pt.adcca.model.ExerciseDetails
import pt.adcca.model.ExerciseMaterial

/** Every field is nullable so a missing one is a validation message, not a deserialization error. */
data class ExerciseRequest(
    val name: String? = null,
    val part: String? = null,
    val form: String? = null,
    val space: String? = null,
    val players: Int? = null,
    val constraints: String? = null,
    val objectives: String? = null,
    val description: String? = null,
    val durationSeconds: Int? = null,
    val repetitions: Int? = null,
    val restSeconds: Int? = null,
    val diagramDocumentId: UUID? = null,
    val details: ExerciseDetails? = null,
    /** The library it goes in, on create; futsal when left out. It never changes afterwards. */
    val sport: String? = null,
    val playersMax: Int? = null,
    val feedback: String? = null,
    val materials: List<ExerciseMaterial>? = null,
    /** The diagram as drawn in the app; [diagramDocumentId] is then its picture. */
    val drawing: DiagramFrame? = null,
)

data class ExerciseSummaryResponse(
    val id: UUID,
    val name: String,
    val part: String,
    val players: Int?,
    val durationSeconds: Int?,
    val objectives: String?,
    val diagramUrl: String?,
    val authorName: String?,
    val authorId: UUID?,
    val updatedAt: Instant,
    /** False until it says what principle it trains. */
    val classified: Boolean,
    val principles: List<String>,
    val sport: String = "Futsal",
    val playersMax: Int? = null,
    /** A goalkeeper's exercise rather than one for field players. */
    val goalkeeper: Boolean = false,
)

data class ExerciseResponse(
    val id: UUID,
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
    val currentVersion: Int,
    /** Who created it; only they can delete it. */
    val authorName: String?,
    val authorId: UUID?,
    val lastEditorName: String?,
    val updatedAt: Instant,
    val sport: String = "Futsal",
    val materials: List<ExerciseMaterial> = emptyList(),
    val drawing: DiagramFrame? = null,
)

/** Exercises picked in the library, to delete or to export together. */
data class ExerciseIdsRequest(
    @field:Size(min = 1, max = 2000)
    val ids: List<UUID> = emptyList(),
)

data class RequestDiagramUploadRequest(
    @field:NotBlank
    @field:Size(max = 255)
    val fileName: String = "",

    @field:Pattern(regexp = "^(image/jpeg|image/png|image/webp)$")
    val contentType: String = "",

    @field:Positive
    val fileSize: Long = 0,
)
