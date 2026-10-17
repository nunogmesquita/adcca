package pt.adcca.service

import org.springframework.stereotype.Component
import pt.adcca.controller.dto.ExerciseRequest
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.model.ExerciseContent
import pt.adcca.model.enums.UtPart

/** Checks what a coach typed for an exercise, in the library or in a training plan. */
@Component
class ExerciseContentValidator(private val documentService: DocumentService) {

    fun part(value: String): UtPart =
        UtPart.entries.firstOrNull { it.name == value } ?: throw BadRequestException(invalid("parte"))

    fun validate(request: ExerciseRequest): ExerciseContent {
        val name = request.name?.trim().orEmpty()
        if (name.isEmpty()) throw BadRequestException(Messages.EXERCISE_NAME_REQUIRED)
        if (name.length > MAX_NAME) throw BadRequestException(invalid("nome"))
        val part = part(request.part.orEmpty())
        within(request.players, 0..MAX_PLAYERS, "nº de jogadores")
        within(request.durationMinutes, 0..MAX_MINUTES, "duração")
        within(request.repetitions, 1..MAX_REPETITIONS, "frequência")
        within(request.restSeconds, 0..MAX_REST, "pausa")
        request.diagramDocumentId?.let { documentService.validateExerciseDiagram(it) }
        return ExerciseContent(
            name = name,
            part = part,
            form = short(request.form, "forma"),
            space = short(request.space, "espaço"),
            players = request.players,
            constraints = long(request.constraints, "condicionantes"),
            objectives = long(request.objectives, "objetivos"),
            description = long(request.description, "descrição"),
            durationMinutes = request.durationMinutes,
            repetitions = request.repetitions,
            restSeconds = request.restSeconds,
            diagramDocumentId = request.diagramDocumentId,
        )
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
        const val MAX_MINUTES = 300
        const val MAX_REPETITIONS = 99
        const val MAX_REST = 3600
    }
}
