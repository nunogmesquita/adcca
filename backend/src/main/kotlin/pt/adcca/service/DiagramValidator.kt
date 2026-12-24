package pt.adcca.service

import kotlin.math.abs
import org.springframework.stereotype.Component
import pt.adcca.model.DiagramFrame
import pt.adcca.model.DiagramItem
import pt.adcca.model.DiagramItemKind
import pt.adcca.model.MaterialItem
import pt.adcca.model.PlayerSide

/**
 * Checks a drawing on the court, of a move or an exercise. Coordinates are metres on a 40x20 court, with a
 * little room outside the lines for a corner kick or a goalkeeper on the line. Fields an item's kind does not
 * use are dropped. Whoever asks says how a field is refused, so the message names what they are saving.
 */
@Component
class DiagramValidator {

    /** [exercise] is whether training material, more than two teams and their names can be on the court. */
    fun validate(frame: DiagramFrame, exercise: Boolean, invalid: (String) -> Nothing): DiagramFrame =
        Check(exercise, invalid).frame(frame)

    private class Check(private val exercise: Boolean, private val invalid: (String) -> Nothing) {

        fun frame(frame: DiagramFrame): DiagramFrame {
            if (frame.items.size > MAX_ITEMS) invalid("elementos do passo")
            val note = frame.note?.trim()?.ifBlank { null }
            if (note != null && note.length > MAX_NOTE) invalid("nota do passo")
            // A text left empty says nothing, so it is not kept.
            val items = frame.items.filterNot { it.kind == DiagramItemKind.TEXT && it.text.isNullOrBlank() }
            return frame.copy(note = note, items = items.map(::item), teamNames = teamNames(frame))
        }

        /** The names given to colours that are on the court; the others say nothing, so they are not kept. */
        private fun teamNames(frame: DiagramFrame): Map<PlayerSide, String>? {
            if (!exercise) return null
            val playing = frame.items.mapNotNull { it.side }.toSet()
            val names = frame.teamNames.orEmpty()
                .filterKeys { it in playing }
                .mapValues { (_, name) -> name?.trim().orEmpty() }
                .filterValues { it.isNotEmpty() }
            if (names.values.any { it.length > MAX_TEAM_NAME }) invalid("nome da equipa")
            return names.ifEmpty { null }
        }

        private fun item(item: DiagramItem): DiagramItem {
            onCourt(item.x, item.y)
            return when (item.kind) {
                DiagramItemKind.PLAYER -> player(item)
                DiagramItemKind.BALL -> DiagramItem(item.kind, item.x, item.y)
                DiagramItemKind.ARROW -> arrow(item)
                DiagramItemKind.BLOCK -> DiagramItem(item.kind, item.x, item.y, angle = angle(item))
                DiagramItemKind.ZONE -> zone(item)
                DiagramItemKind.TEXT -> label(item)
                DiagramItemKind.OBJECT -> material(item)
            }
        }

        private fun player(item: DiagramItem): DiagramItem {
            val label = item.label?.trim().orEmpty()
            if (item.side == null || label.length > MAX_LABEL) invalidItem()
            if (!exercise && item.side !in MOVE_SIDES) invalidItem()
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

        private fun angle(item: DiagramItem): Double {
            if (item.angle != null && abs(item.angle) > FULL_TURN) invalidItem()
            return item.angle ?: 0.0
        }

        private fun material(item: DiagramItem): DiagramItem {
            if (!exercise || item.material !in DRAWN) invalidItem()
            return DiagramItem(item.kind, item.x, item.y, angle = angle(item), material = item.material)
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

        private fun invalidItem(): Nothing = invalid("elemento do desenho")
    }

    private companion object {
        /** The material that has a picture on the court; balls are drawn as the ball. */
        val DRAWN = setOf(
            MaterialItem.CONES, MaterialItem.SINALIZADORES, MaterialItem.MINI_BALIZAS, MaterialItem.BALIZAS,
            MaterialItem.ESTACAS, MaterialItem.ARCOS, MaterialItem.BARREIRAS, MaterialItem.ESCADA_COORDENACAO,
            MaterialItem.BANCO,
        )

        /** A move is ours against theirs. */
        val MOVE_SIDES = setOf(PlayerSide.OURS, PlayerSide.THEIRS)
        const val MAX_TEAM_NAME = 20
        const val MAX_ITEMS = 40
        const val MAX_NOTE = 200
        const val MAX_LABEL = 3
        const val MAX_SHIRT = 99
        const val MAX_LABEL_TEXT = 60
        const val MAX_BEND = 10.0
        const val FULL_TURN = 360.0
        const val MIN_ZONE = 0.5
        const val COURT_LENGTH = 40.0
        const val COURT_WIDTH = 20.0
        const val MARGIN = 3.0
    }
}
