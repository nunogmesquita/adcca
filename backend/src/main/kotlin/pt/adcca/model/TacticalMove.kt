package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.Table
import java.util.UUID
import org.hibernate.annotations.JdbcTypeCode
import org.hibernate.type.SqlTypes

/** Which part of the court a step shows. */
enum class CourtView { FULL, HALF_ATTACK, HALF_DEFENCE }

/** What sits on a diagram. Each kind uses only some of [DiagramItem]'s fields. */
enum class DiagramItemKind { PLAYER, BALL, ARROW, BLOCK, ZONE, TEXT, OBJECT }

/**
 * Whose a player is, which is also its colour: ours red and theirs orange. An exercise can have more teams, or
 * jokers, told apart by the other colours.
 */
enum class PlayerSide { OURS, THEIRS, BLUE, GREEN, PINK }

/**
 * Pass is solid, run dashed, dribble wavy and shot a double line, as on the print legend. A line is only a
 * line: it has no head and nobody follows it.
 */
enum class ArrowStyle { PASS, RUN, DRIBBLE, SHOT, LINE }

/**
 * One thing on a court diagram, in metres from the top-left corner of a 40x20 court: x along the length,
 * y across. A player has a side and a label of up to 3 letters (GR, FX, AD, AE, PV for ours, numbers for theirs);
 * an arrow runs from (x, y) to (toX, toY) and bends by [bend] metres; a block is a bar turned by [angle]
 * degrees; a zone is a [w] by [h] rectangle; a text has [text]. An object, only in exercises, is a piece of
 * [material] turned by [angle] degrees.
 */
data class DiagramItem(
    val kind: DiagramItemKind = DiagramItemKind.PLAYER,
    val x: Double = 0.0,
    val y: Double = 0.0,
    val side: PlayerSide? = null,
    val label: String? = null,
    val number: Int? = null,
    val style: ArrowStyle? = null,
    val toX: Double? = null,
    val toY: Double? = null,
    val bend: Double? = null,
    val angle: Double? = null,
    val w: Double? = null,
    val h: Double? = null,
    val text: String? = null,
    val material: MaterialItem? = null,
)

/**
 * One step of a move: a diagram and a line saying what happens in it. In an exercise, [teamNames] says who the
 * players of a colour are, as "Joker".
 */
data class DiagramFrame(
    val view: CourtView = CourtView.FULL,
    val note: String? = null,
    val items: List<DiagramItem> = emptyList(),
    val teamNames: Map<PlayerSide, String?>? = null,
)

/** What describes a move. It is a library move's current content and every saved version. */
data class MoveContent(
    val title: String = "",
    val moment: String = "",
    val tactic: String? = null,
    val keyPoints: List<String> = emptyList(),
    val frames: List<DiagramFrame> = emptyList(),
    val principles: List<String> = emptyList(),
    val exerciseIds: List<UUID> = emptyList(),
    /** A picture brought from elsewhere, for moves not redrawn in the app. */
    val imageDocumentId: UUID? = null,
    /** How fast it plays: 1 is the usual pace, 2 twice as fast. */
    val speed: Double = 1.0,
)

@Entity
@Table(name = "tactical_moves")
class TacticalMove(

    @Column(nullable = false, length = 120)
    var title: String,

    @Column(name = "moment_code", nullable = false, length = 40)
    var moment: String,

    @Column(length = 20)
    var tactic: String? = null,

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "key_points", columnDefinition = "jsonb", nullable = false)
    var keyPoints: List<String> = emptyList(),

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb", nullable = false)
    var frames: List<DiagramFrame> = emptyList(),

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb", nullable = false)
    var principles: List<String> = emptyList(),

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "exercise_ids", columnDefinition = "jsonb", nullable = false)
    var exerciseIds: List<UUID> = emptyList(),

    @Column(name = "image_document_id")
    var imageDocumentId: UUID? = null,

    @JdbcTypeCode(SqlTypes.NUMERIC)
    @Column(nullable = false, precision = 3, scale = 2)
    var speed: Double = 1.0,

    /** The library move this one was copied from, so a team can keep its own version. */
    @Column(name = "forked_from_id")
    var forkedFromId: UUID? = null,

    @Column(name = "current_version", nullable = false)
    var currentVersion: Int = 1,

    @Column(name = "created_by")
    var createdBy: UUID? = null,

    @Column(name = "updated_by")
    var updatedBy: UUID? = null,

) : BaseEntity() {

    fun content() =
        MoveContent(title, moment, tactic, keyPoints, frames, principles, exerciseIds, imageDocumentId, speed)

    fun apply(content: MoveContent) {
        title = content.title
        moment = content.moment
        tactic = content.tactic
        keyPoints = content.keyPoints
        frames = content.frames
        principles = content.principles
        exerciseIds = content.exerciseIds
        imageDocumentId = content.imageDocumentId
        speed = content.speed
    }
}

/** One saved state of a library move, kept so an overwrite can be undone. */
@Entity
@Table(name = "tactical_move_versions")
class TacticalMoveVersion(

    @Column(name = "move_id", nullable = false)
    var moveId: UUID,

    @Column(name = "version_no", nullable = false)
    var versionNo: Int,

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(nullable = false, columnDefinition = "jsonb")
    var content: MoveContent,

    @Column(name = "author_id")
    var authorId: UUID? = null,

) : BaseEntity()
