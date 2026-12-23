package pt.adcca.service

import java.util.UUID
import org.springframework.stereotype.Component
import pt.adcca.controller.dto.ExerciseContentResponse
import pt.adcca.controller.dto.PlanExerciseRequest
import pt.adcca.controller.dto.PlanExerciseResponse
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.model.ExerciseContent
import pt.adcca.model.UtPlanExercise
import pt.adcca.repository.UtPlanExerciseRepository

/** What plans and templates share: validating and storing their exercises, and showing them. */
@Component
class UtPlanSupport(
    private val exerciseRepository: UtPlanExerciseRepository,
    private val validator: ExerciseContentValidator,
    private val documentService: DocumentService,
) {

    /** The checked exercises, in the order the coach put them. */
    fun validated(requests: List<PlanExerciseRequest>?): List<Pair<PlanExerciseRequest, ExerciseContent>> {
        val list = requests.orEmpty()
        if (list.size > MAX_EXERCISES) throw BadRequestException(Messages.PLAN_TOO_MANY.format(MAX_EXERCISES))
        return list.map { request ->
            val content = request.content ?: throw BadRequestException(Messages.PLAN_EXERCISE_INVALID)
            request to validator.validate(content)
        }
    }

    fun text(value: String?, field: String): String? = validator.longText(value, field)

    /** Replaces the plan's exercises with those given. */
    fun replace(planId: UUID, exercises: List<Pair<PlanExerciseRequest, ExerciseContent>>) {
        exerciseRepository.deleteByPlanId(planId)
        exerciseRepository.flush()
        exerciseRepository.saveAll(
            exercises.mapIndexed { index, (request, content) ->
                UtPlanExercise(
                    planId,
                    index,
                    request.sourceExerciseId,
                    request.sourceVersion,
                    content,
                    request.notDone ?: false,
                )
            },
        )
    }

    /** What each plan's exercises say, without the addresses of their pictures. */
    fun contentsOf(planIds: Collection<UUID>): Map<UUID, List<ExerciseContent>> =
        exerciseRepository.findByPlanIdInOrderByPosition(planIds).groupBy({ it.planId }, { it.content })

    fun exercisesOf(planIds: Collection<UUID>): Map<UUID, List<PlanExerciseResponse>> {
        val rows = exerciseRepository.findByPlanIdInOrderByPosition(planIds)
        val urls = documentService.getDownloadUrls(rows.mapNotNull { it.content.diagramDocumentId })
        return rows.groupBy({ it.planId }) { row ->
            PlanExerciseResponse(row.sourceExerciseId, row.sourceVersion, toResponse(row.content, urls), row.notDone)
        }
    }

    private fun toResponse(content: ExerciseContent, urls: Map<UUID, String>) = ExerciseContentResponse(
        name = content.name,
        part = content.part.name,
        form = content.form,
        space = content.space,
        players = content.players,
        playersMax = content.playersMax,
        constraints = content.constraints,
        objectives = content.objectives,
        description = content.description,
        feedback = content.feedback,
        durationSeconds = content.durationSeconds,
        repetitions = content.repetitions,
        restSeconds = content.restSeconds,
        diagramDocumentId = content.diagramDocumentId,
        diagramUrl = content.diagramDocumentId?.let { urls[it] },
        details = content.details,
        materials = content.materials,
        drawing = content.drawing,
    )

    private companion object {
        const val MAX_EXERCISES = 30
    }
}
