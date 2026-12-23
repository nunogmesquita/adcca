package pt.adcca.service

import java.util.UUID
import kotlin.math.abs
import org.springframework.stereotype.Component
import pt.adcca.controller.dto.MoveRequest
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.model.DiagramFrame
import pt.adcca.model.DiagramItem
import pt.adcca.model.DiagramItemKind
import pt.adcca.model.MoveContent
import pt.adcca.repository.ExerciseRepository

/**
 * Checks a move a coach drew. Coordinates are metres on a 40x20 court, with a little room outside the lines
 * for a corner kick or a goalkeeper on the line. Fields an item's kind does not use are dropped.
 */
@Component
class MoveContentValidator(
    private val documentService: DocumentService,
    private val referencialService: ReferencialService,
    private val exerciseRepository: ExerciseRepository,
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
            frames = frames.map(::frame),
            principles = principles(request.principles.orEmpty()),
            exerciseIds = exercises(request.exerciseIds.orEmpty()),
            imageDocumentId = request.imageDocumentId,
        )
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

    private fun frame(frame: DiagramFrame): DiagramFrame {
        if (frame.items.size > MAX_ITEMS) throw BadRequestException(invalid("elementos do passo"))
        // A text left empty says nothing, so it is not kept.
        val items = frame.items.filterNot { it.kind == DiagramItemKind.TEXT && it.text.isNullOrBlank() }
        return frame.copy(note = text(frame.note, MAX_NOTE, "nota do passo"), items = items.map(::item))
    }

    private fun item(item: DiagramItem): DiagramItem {
        onCourt(item.x, item.y)
        return when (item.kind) {
            DiagramItemKind.PLAYER -> player(item)
            DiagramItemKind.BALL -> DiagramItem(item.kind, item.x, item.y)
            DiagramItemKind.ARROW -> arrow(item)
            DiagramItemKind.BLOCK -> block(item)
            DiagramItemKind.ZONE -> zone(item)
            DiagramItemKind.TEXT -> label(item)
        }
    }

    private fun player(item: DiagramItem): DiagramItem {
        val label = item.label?.trim().orEmpty()
        if (item.side == null || label.length > MAX_LABEL) invalidItem()
        if (item.number != null && item.number !in 1..MAX_SHIRT) invalidItem()
        return DiagramItem(item.kind, item.x, item.y, side = item.side, label = label, number = item.number)
    }

    private fun arrow(item: DiagramItem): DiagramItem {
        val toX = item.toX ?: invalidItem()
        val toY = item.toY ?: invalidItem()
        onCourt(toX, toY)
        if (item.style == null || (item.bend != null && abs(item.bend) > MAX_BEND)) invalidItem()
        return DiagramItem(item.kind, item.x, item.y, style = item.style, toX = toX, toY = toY, bend = item.bend)
    }

    private fun block(item: DiagramItem): DiagramItem {
        if (item.angle != null && abs(item.angle) > FULL_TURN) invalidItem()
        return DiagramItem(item.kind, item.x, item.y, angle = item.angle ?: 0.0)
    }

    private fun zone(item: DiagramItem): DiagramItem {
        val w = item.w ?: invalidItem()
        val h = item.h ?: invalidItem()
        if (w !in MIN_ZONE..COURT_LENGTH || h !in MIN_ZONE..COURT_WIDTH) invalidItem()
        return DiagramItem(item.kind, item.x, item.y, w = w, h = h)
    }

    private fun label(item: DiagramItem): DiagramItem {
        val text = item.text?.trim().orEmpty()
        if (text.isEmpty() || text.length > MAX_LABEL_TEXT) invalidItem()
        return DiagramItem(item.kind, item.x, item.y, text = text)
    }

    private fun onCourt(x: Double, y: Double) {
        if (x !in -MARGIN..COURT_LENGTH + MARGIN || y !in -MARGIN..COURT_WIDTH + MARGIN) invalidItem()
    }

    private fun invalidItem(): Nothing = throw BadRequestException(invalid("elemento do desenho"))

    private fun invalid(field: String) = Messages.MOVE_FIELD_INVALID.format(field)

    private fun text(value: String?, max: Int, field: String): String? {
        val trimmed = value?.trim()?.ifBlank { null }
        if (trimmed != null && trimmed.length > max) throw BadRequestException(invalid(field))
        return trimmed
    }

    private companion object {
        const val MAX_TITLE = 120
        const val MAX_TACTIC = 20
        const val MAX_POINTS = 6
        const val MAX_POINT = 160
        const val MAX_FRAMES = 4
        const val MAX_ITEMS = 40
        const val MAX_NOTE = 200
        const val MAX_LABEL = 3
        const val MAX_SHIRT = 99
        const val MAX_LABEL_TEXT = 60
        const val MAX_PRINCIPLES = 4
        const val MAX_EXERCISES = 6
        const val MAX_BEND = 10.0
        const val FULL_TURN = 360.0
        const val MIN_ZONE = 0.5
        const val COURT_LENGTH = 40.0
        const val COURT_WIDTH = 20.0
        const val MARGIN = 3.0
    }
}
