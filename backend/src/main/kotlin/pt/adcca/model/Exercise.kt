package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.Table
import java.util.UUID
import org.hibernate.annotations.JdbcTypeCode
import org.hibernate.type.SqlTypes
import pt.adcca.model.enums.UtPart

/** The FPF training-control sheet's content categories. */
enum class FpfCategory { ATAQUE, DEFESA, TRANSICOES, ESQUEMAS_TATICOS, GERAL, GUARDA_REDES }

/** Whether an exercise is played or isolated technique, which the 25% rule counts. */
enum class TaskType { GAME_BASED, ISOLATED }

/** The club's training material an exercise can ask for. */
enum class MaterialItem {
    BOLAS, CONES, SINALIZADORES, COLETES, MINI_BALIZAS, BALIZAS, ESTACAS, ARCOS, BARREIRAS,
    ESCADA_COORDENACAO, ELASTICOS, BOLAS_MEDICINAIS, BANCO,
}

/** How many of one item an exercise needs. */
data class ExerciseMaterial(val item: MaterialItem = MaterialItem.BOLAS, val quantity: Int = 1)

/** What an exercise trains, in the Referencial's codes, and how it is set up. */
data class ExerciseDetails(
    val fpfCategory: FpfCategory? = null,
    val moment: String? = null,
    val principles: List<String> = emptyList(),
    val fundamentos: List<String> = emptyList(),
    val actions: List<String> = emptyList(),
    /** For example GR+3x2+GR. */
    val numericalRelation: String? = null,
    val lengthMeters: Int? = null,
    val widthMeters: Int? = null,
    val taskType: TaskType? = null,
    /** From 1, fully controlled, to 5, like a game. */
    val controlChaos: Int? = null,
    val contact: Boolean? = null,
    /** A goalkeeper's exercise rather than one for field players; futsal only. */
    val goalkeeper: Boolean = false,
)

/** Seconds as whole minutes, to the nearest: totals are shown in minutes. */
fun roundedMinutes(seconds: Int): Int = (seconds + SECONDS_PER_MINUTE / 2) / SECONDS_PER_MINUTE

private const val SECONDS_PER_MINUTE = 60

/** What describes an exercise. It is a library exercise's current content, a saved version, and a plan's copy. */
data class ExerciseContent(
    val name: String = "",
    val part: UtPart = UtPart.MAIN,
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
    val details: ExerciseDetails = ExerciseDetails(),
    /** The upper end when the number of players is a range; [players] is then the lower one. */
    val playersMax: Int? = null,
    /** What the coach points out while it runs. */
    val feedback: String? = null,
    /** What it needs, one entry per item. */
    val materials: List<ExerciseMaterial> = emptyList(),
    /** The diagram as drawn in the app, to change it later; the document is then its picture. */
    val drawing: DiagramFrame? = null,
) {
    /** Seconds the exercise takes: one go times the number of goes. */
    fun volumeSeconds(): Int = (durationSeconds ?: 0) * (repetitions ?: 1)
}

@Entity
@Table(name = "exercises")
class Exercise(

    @Column(nullable = false, length = 160)
    var name: String,

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    var part: UtPart,

    @Column(length = 160)
    var form: String? = null,

    @Column(length = 160)
    var space: String? = null,

    var players: Int? = null,

    @Column(name = "constraints_text", columnDefinition = "text")
    var constraints: String? = null,

    @Column(columnDefinition = "text")
    var objectives: String? = null,

    @Column(columnDefinition = "text")
    var description: String? = null,

    @Column(name = "duration_seconds")
    var durationSeconds: Int? = null,

    var repetitions: Int? = null,

    @Column(name = "rest_seconds")
    var restSeconds: Int? = null,

    @Column(name = "diagram_document_id")
    var diagramDocumentId: UUID? = null,

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "details", columnDefinition = "jsonb", nullable = false)
    var details: ExerciseDetails = ExerciseDetails(),

    @Column(name = "current_version", nullable = false)
    var currentVersion: Int = 1,

    @Column(name = "created_by")
    var createdBy: UUID? = null,

    @Column(name = "updated_by")
    var updatedBy: UUID? = null,

    /** The sport whose library it is in; set when it is created. */
    @Column(nullable = false, length = 50)
    var sport: String = "Futsal",

    @Column(name = "players_max")
    var playersMax: Int? = null,

    @Column(columnDefinition = "text")
    var feedback: String? = null,

) : BaseEntity() {

    /** What it needs, one entry per item. */
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(nullable = false, columnDefinition = "jsonb")
    var materials: List<ExerciseMaterial> = emptyList()

    /** The diagram as drawn in the app; none when it was brought as an image. */
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    var drawing: DiagramFrame? = null

    fun content() = ExerciseContent(
        name, part, form, space, players, constraints, objectives, description,
        durationSeconds, repetitions, restSeconds, diagramDocumentId, details, playersMax, feedback, materials,
        drawing,
    )

    fun apply(content: ExerciseContent) {
        name = content.name
        part = content.part
        form = content.form
        space = content.space
        players = content.players
        playersMax = content.playersMax
        feedback = content.feedback
        materials = content.materials
        drawing = content.drawing
        constraints = content.constraints
        objectives = content.objectives
        description = content.description
        durationSeconds = content.durationSeconds
        repetitions = content.repetitions
        restSeconds = content.restSeconds
        diagramDocumentId = content.diagramDocumentId
        details = content.details
    }

    /** Classified once it says what principle it trains; a goalkeeper's, which ações. */
    val classified: Boolean get() =
        if (details.goalkeeper) details.actions.isNotEmpty() else details.principles.isNotEmpty()
}
