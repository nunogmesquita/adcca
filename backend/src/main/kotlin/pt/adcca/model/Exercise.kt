package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.Table
import java.util.UUID
import pt.adcca.model.enums.UtPart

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
    val durationMinutes: Int? = null,
    val repetitions: Int? = null,
    val restSeconds: Int? = null,
    val diagramDocumentId: UUID? = null,
)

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

    @Column(name = "duration_minutes")
    var durationMinutes: Int? = null,

    var repetitions: Int? = null,

    @Column(name = "rest_seconds")
    var restSeconds: Int? = null,

    @Column(name = "diagram_document_id")
    var diagramDocumentId: UUID? = null,

    @Column(name = "current_version", nullable = false)
    var currentVersion: Int = 1,

    @Column(name = "created_by")
    var createdBy: UUID? = null,

    @Column(name = "updated_by")
    var updatedBy: UUID? = null,

) : BaseEntity() {

    fun content() = ExerciseContent(
        name, part, form, space, players, constraints, objectives, description,
        durationMinutes, repetitions, restSeconds, diagramDocumentId,
    )

    fun apply(content: ExerciseContent) {
        name = content.name
        part = content.part
        form = content.form
        space = content.space
        players = content.players
        constraints = content.constraints
        objectives = content.objectives
        description = content.description
        durationMinutes = content.durationMinutes
        repetitions = content.repetitions
        restSeconds = content.restSeconds
        diagramDocumentId = content.diagramDocumentId
    }
}
