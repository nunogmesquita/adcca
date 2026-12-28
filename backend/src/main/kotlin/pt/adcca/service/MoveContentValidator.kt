package pt.adcca.service

import java.util.UUID
import org.springframework.stereotype.Component
import pt.adcca.controller.dto.MoveRequest
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.model.MoveContent
import pt.adcca.repository.ExerciseRepository

/** Checks a move a coach drew and what they wrote about it. */
@Component
class MoveContentValidator(
    private val documentService: DocumentService,
    private val referencialService: ReferencialService,
    private val exerciseRepository: ExerciseRepository,
    private val diagrams: DiagramValidator,
) {

    fun validate(request: MoveRequest): MoveContent {
        val title = request.title?.trim().orEmpty()
        if (title.isEmpty()) throw BadRequestException(Messages.MOVE_TITLE_REQUIRED)
        if (title.length > MAX_TITLE) throw BadRequestException(invalid("nome"))
        val frames = request.frames.orEmpty()
        if (frames.size > MAX_FRAMES) throw BadRequestException(invalid("passos"))
        if (frames.isEmpty() && request.imageDocumentId == null) throw BadRequestException(Messages.MOVE_NEEDS_DRAWING)
        request.imageDocumentId?.let { documentService.validateExerciseDiagram(it) }
        return MoveContent(
            title = title,
            moment = moment(request.moment),
            tactic = text(request.tactic, MAX_TACTIC, "sistema"),
            keyPoints = keyPoints(request.keyPoints.orEmpty()),
            frames = frames.map { diagrams.validate(it, exercise = false, invalid = ::refuse) },
            principles = principles(request.principles.orEmpty()),
            exerciseIds = exercises(request.exerciseIds.orEmpty()),
            imageDocumentId = request.imageDocumentId,
            speed = speed(request.speed),
        )
    }

    private fun speed(value: Double?): Double {
        if (value != null && value !in SPEEDS) throw BadRequestException(invalid("velocidade"))
        return value ?: 1.0
    }

    private fun moment(code: String?): String {
        val known = referencialService.referencial().moments.map { it.code }
        if (code == null || code !in known) throw BadRequestException(invalid("momento"))
        return code
    }

    private fun principles(codes: List<String>): List<String> {
        val known = referencialService.referencial().principles.map { it.code }
        if (codes.size > MAX_PRINCIPLES || !known.containsAll(codes)) throw BadRequestException(invalid("princípios"))
        return codes.distinct()
    }

    private fun exercises(ids: List<UUID>): List<UUID> {
        val distinct = ids.distinct()
        if (distinct.size > MAX_EXERCISES || exerciseRepository.findAllById(distinct).size != distinct.size) {
            throw BadRequestException(invalid("exercícios"))
        }
        return distinct
    }

    private fun keyPoints(points: List<String>): List<String> {
        val kept = points.mapNotNull { it.trim().ifEmpty { null } }
        if (kept.size > MAX_POINTS || kept.any { it.length > MAX_POINT }) {
            throw BadRequestException(
                invalid("pontos-chave"),
            )
        }
        return kept
    }

    private fun refuse(field: String): Nothing = throw BadRequestException(invalid(field))

    private fun invalid(field: String) = Messages.MOVE_FIELD_INVALID.format(field)

    private fun text(value: String?, max: Int, field: String): String? {
        val trimmed = value?.trim()?.ifBlank { null }
        if (trimmed != null && trimmed.length > max) throw BadRequestException(invalid(field))
        return trimmed
    }

    private companion object {
        val SPEEDS = setOf(0.5, 0.75, 1.0, 1.25, 1.5, 1.75, 2.0)
        const val MAX_TITLE = 120
        const val MAX_TACTIC = 20
        const val MAX_POINTS = 6
        const val MAX_POINT = 160
        const val MAX_FRAMES = 12
        const val MAX_PRINCIPLES = 4
        const val MAX_EXERCISES = 6
    }
}
