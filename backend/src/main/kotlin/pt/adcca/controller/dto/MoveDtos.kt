package pt.adcca.controller.dto

import java.time.Instant
import java.util.UUID
import pt.adcca.model.DiagramFrame

/** Every field is nullable so a missing one is a validation message, not a deserialization error. */
data class MoveRequest(
    val title: String? = null,
    val moment: String? = null,
    val tactic: String? = null,
    val keyPoints: List<String>? = null,
    val frames: List<DiagramFrame>? = null,
    val principles: List<String>? = null,
    val exerciseIds: List<UUID>? = null,
    val imageDocumentId: UUID? = null,
    val speed: Double? = null,
)

/** A move as lists, cadernos and game plans show it: enough to draw it small and name it. */
data class MoveSummaryResponse(
    val id: UUID,
    val title: String,
    val moment: String,
    val tactic: String?,
    val keyPoints: List<String>,
    val frames: List<DiagramFrame>,
    val principles: List<String>,
    val imageUrl: String?,
    val authorName: String?,
    val authorId: UUID?,
    val forkedFromId: UUID?,
    val updatedAt: Instant,
)

data class MoveVersionResponse(
    val versionNo: Int,
    val authorName: String?,
    val createdAt: Instant,
    val title: String,
)

data class MoveResponse(
    val id: UUID,
    val title: String,
    val moment: String,
    val tactic: String?,
    val keyPoints: List<String>,
    val frames: List<DiagramFrame>,
    val principles: List<String>,
    val exerciseIds: List<UUID>,
    val imageDocumentId: UUID?,
    val speed: Double,
    val imageUrl: String?,
    val forkedFromId: UUID?,
    val currentVersion: Int,
    val authorName: String?,
    val authorId: UUID?,
    val lastEditorName: String?,
    val updatedAt: Instant,
    /** Whether this coach may overwrite it; otherwise they copy it. */
    val canEdit: Boolean,
    val versions: List<MoveVersionResponse>,
)
