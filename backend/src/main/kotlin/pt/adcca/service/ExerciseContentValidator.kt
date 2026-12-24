package pt.adcca.service

import org.springframework.stereotype.Component
import pt.adcca.controller.dto.ExerciseRequest
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.model.DiagramFrame
import pt.adcca.model.ExerciseContent
import pt.adcca.model.ExerciseDetails
import pt.adcca.model.ExerciseMaterial
import pt.adcca.model.enums.ActionGrouping
import pt.adcca.model.enums.UtPart

/** Checks what a coach typed for an exercise, in the library or in a training plan. */
@Component
class ExerciseContentValidator(
    private val documentService: DocumentService,
    private val referencialService: ReferencialService,
    private val diagrams: DiagramValidator,
) {

    fun part(value: String): UtPart =
        UtPart.entries.firstOrNull { it.name == value } ?: throw BadRequestException(invalid("parte"))

    fun validate(request: ExerciseRequest): ExerciseContent {
        val name = request.name?.trim().orEmpty()
        if (name.isEmpty()) throw BadRequestException(Messages.EXERCISE_NAME_REQUIRED)
        if (name.length > MAX_NAME) throw BadRequestException(invalid("nome"))
        val part = part(request.part.orEmpty())
        within(request.players, 0..MAX_PLAYERS, "nº de jogadores")
        playersRange(request.players, request.playersMax)
        within(request.durationSeconds, 0..MAX_DURATION_SECONDS, "duração")
        within(request.repetitions, 1..MAX_REPETITIONS, "frequência")
        within(request.restSeconds, 0..MAX_REST, "pausa")
        request.diagramDocumentId?.let { documentService.validateExerciseDiagram(it) }
        return ExerciseContent(
            name = name,
            part = part,
            form = short(request.form, "forma"),
            space = short(request.space, "espaço"),
            players = request.players,
            playersMax = request.playersMax?.takeIf { it != request.players },
            constraints = long(request.constraints, "condicionantes"),
            objectives = long(request.objectives, "comportamentos desejados"),
            description = long(request.description, "descrição"),
            feedback = long(request.feedback, "aspetos a realçar"),
            durationSeconds = request.durationSeconds,
            repetitions = request.repetitions,
            restSeconds = request.restSeconds,
            diagramDocumentId = request.diagramDocumentId,
            details = details(request.details ?: ExerciseDetails()),
            materials = materials(request.materials.orEmpty()),
            drawing = drawing(request),
        )
    }

    /** A drawing comes with its picture, which is what lists, plans and PDFs show. */
    private fun drawing(request: ExerciseRequest): DiagramFrame? {
        if (request.drawing == null || request.diagramDocumentId == null) return null
        return diagrams.validate(request.drawing, exercise = true) { throw BadRequestException(invalid(it)) }
    }

    /** Each item once, in a sensible amount. */
    private fun materials(materials: List<ExerciseMaterial>): List<ExerciseMaterial> {
        val repeated = materials.map { it.item }.toSet().size != materials.size
        if (repeated || materials.any { it.quantity !in 1..MAX_QUANTITY }) {
            throw BadRequestException(invalid("material"))
        }
        return materials
    }

    /** The upper end needs a lower one and cannot be under it. */
    private fun playersRange(least: Int?, most: Int?) {
        if (most == null) return
        if (least == null || most !in least..MAX_PLAYERS) throw BadRequestException(invalid("nº de jogadores"))
    }

    /** Codes must exist in the Referencial; fundamentos and actions are the coach's choice beyond that. */
    private fun details(details: ExerciseDetails): ExerciseDetails {
        within(details.lengthMeters, 1..MAX_METERS, "comprimento")
        within(details.widthMeters, 1..MAX_METERS, "largura")
        within(details.controlChaos, 1..MAX_CONTROL_CHAOS, "controlo-caos")
        val tagged = details.moment != null || details.principles.isNotEmpty() ||
            details.fundamentos.isNotEmpty() || details.actions.isNotEmpty()
        if (tagged) requireKnown(details)
        return forPlayers(details)
            .copy(numericalRelation = text(details.numericalRelation, MAX_RELATION, "relação numérica"))
    }

    /**
     * A goalkeeper's exercise trains only the goalkeeper's ações, and a field players' one none of
     * them. What does not fit is dropped rather than refused, so an exercise tagged before the split
     * still saves.
     */
    private fun forPlayers(details: ExerciseDetails): ExerciseDetails {
        if (details.actions.isEmpty() && !details.goalkeeper) return details
        val goalkeeperActions = referencialService.referencial().actions
            .filter { it.grouping == ActionGrouping.GOALKEEPER }
            .map { it.code }
            .toSet()
        return if (details.goalkeeper) {
            details.copy(
                principles = emptyList(),
                fundamentos = emptyList(),
                actions = details.actions.filter { it in goalkeeperActions },
            )
        } else {
            details.copy(actions = details.actions.filterNot { it in goalkeeperActions })
        }
    }

    private fun requireKnown(details: ExerciseDetails) {
        val known = referencialService.referencial()
        if (details.moment != null && known.moments.none { it.code == details.moment }) {
            throw BadRequestException(invalid("momento"))
        }
        if (!known.principles.map { it.code }.containsAll(details.principles)) {
            throw BadRequestException(invalid("princípios"))
        }
        if (!known.fundamentos.map { it.code }.containsAll(details.fundamentos)) {
            throw BadRequestException(invalid("fundamentos"))
        }
        if (!known.actions.map { it.code }.containsAll(details.actions)) {
            throw BadRequestException(invalid("ações"))
        }
    }

    /** A free text of up to [MAX_LONG] letters, or null when blank. */
    fun longText(value: String?, field: String): String? = text(value, MAX_LONG, field)

    private fun invalid(field: String) = Messages.EXERCISE_FIELD_INVALID.format(field)

    private fun within(value: Int?, range: IntRange, field: String) {
        if (value != null && value !in range) throw BadRequestException(invalid(field))
    }

    private fun short(value: String?, field: String): String? = text(value, MAX_SHORT, field)

    private fun long(value: String?, field: String): String? = longText(value, field)

    private fun text(value: String?, max: Int, field: String): String? {
        val trimmed = value?.trim()?.ifBlank { null }
        if (trimmed != null && trimmed.length > max) throw BadRequestException(invalid(field))
        return trimmed
    }

    private companion object {
        const val MAX_NAME = 160
        const val MAX_SHORT = 160
        const val MAX_LONG = 4000
        const val MAX_PLAYERS = 40
        const val MAX_DURATION_SECONDS = 18_000
        const val MAX_REPETITIONS = 99
        const val MAX_REST = 3600
        const val MAX_METERS = 60
        const val MAX_CONTROL_CHAOS = 5
        const val MAX_RELATION = 40
        const val MAX_QUANTITY = 99
    }
}
