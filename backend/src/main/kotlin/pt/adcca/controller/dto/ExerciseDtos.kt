package pt.adcca.controller.dto

import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Pattern
import jakarta.validation.constraints.Positive
import jakarta.validation.constraints.Size
import java.time.Instant
import java.util.UUID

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
    val durationMinutes: Int? = null,
    val repetitions: Int? = null,
    val restSeconds: Int? = null,
    val diagramDocumentId: UUID? = null,
)

data class ExerciseSummaryResponse(
    val id: UUID,
    val name: String,
    val part: String,
    val players: Int?,
    val durationMinutes: Int?,
    val objectives: String?,
    val diagramUrl: String?,
    val authorName: String?,
    val authorId: UUID?,
    val updatedAt: Instant,
)

data class ExerciseVersionResponse(
    val versionNo: Int,
    val authorName: String?,
    val createdAt: Instant,
    val name: String,
)

data class ExerciseResponse(
    val id: UUID,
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
    val currentVersion: Int,
    /** Who created it; only they can delete it. */
    val authorName: String?,
    val authorId: UUID?,
    val lastEditorName: String?,
    val updatedAt: Instant,
    val versions: List<ExerciseVersionResponse>,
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
