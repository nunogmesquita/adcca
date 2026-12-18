package pt.adcca.service

import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.model.roundedMinutes
import pt.adcca.controller.dto.SaveTemplateRequest
import pt.adcca.controller.dto.TemplateResponse
import pt.adcca.controller.dto.TemplateSummaryResponse
import pt.adcca.error.BadRequestException
import pt.adcca.error.ForbiddenException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.UtPlan
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.UtPlanRepository

/** Training templates: plans without a date that any coach of the club can start a session from. */
@Service
class UtTemplateService(
    private val planRepository: UtPlanRepository,
    private val coachRepository: CoachRepository,
    private val support: UtPlanSupport,
    private val sports: LibrarySports,
) {

    @Transactional(readOnly = true)
    fun list(sport: String? = null): List<TemplateSummaryResponse> {
        val templates = planRepository.findByTemplateNameIsNotNullOrderByTemplateName()
            .filter { sport == null || it.templateSport == sport }
        val exercises = support.exercisesOf(templates.map { it.id!! })
        val names = authorNames(templates)
        return templates.map { t ->
            val own = exercises[t.id].orEmpty()
            TemplateSummaryResponse(
                id = t.id!!,
                name = t.templateName!!,
                exerciseCount = own.size,
                totalMinutes = roundedMinutes(
                    own.sumOf { (it.content.durationSeconds ?: 0) * (it.content.repetitions ?: 1) },
                ),
                authorName = t.createdBy?.let { names[it] },
                authorId = t.createdBy,
                sport = t.templateSport ?: SportRules.FUTSAL,
            )
        }
    }

    @Transactional(readOnly = true)
    fun get(id: UUID): TemplateResponse = toResponse(find(id))

    @Transactional
    fun create(coachId: UUID, request: SaveTemplateRequest): TemplateResponse {
        val name = request.name?.trim().orEmpty()
        if (name.isEmpty()) throw BadRequestException(Messages.TEMPLATE_NAME_REQUIRED)
        if (name.length > MAX_NAME) throw BadRequestException(Messages.TEMPLATE_NAME_REQUIRED)
        val exercises = support.validated(request.exercises)
        val plan = planRepository.saveAndFlush(
            UtPlan(
                templateName = name,
                templateSport = sports.require(request.sport),
                objectives = support.text(request.objectives, "objetivos"),
                material = support.text(request.material, "material"),
                createdBy = coachId,
                updatedBy = coachId,
            ),
        )
        support.replace(plan.id!!, exercises)
        return toResponse(plan)
    }

    @Transactional
    fun delete(coachId: UUID, id: UUID) {
        val template = find(id)
        if (template.createdBy != coachId) throw ForbiddenException(Messages.TEMPLATE_ONLY_AUTHOR_DELETES)
        planRepository.delete(template)
    }

    private fun find(id: UUID): UtPlan =
        planRepository.findById(id).filter { it.templateName != null }
            .orElseThrow { NotFoundException(Messages.TEMPLATE_NOT_FOUND) }

    private fun toResponse(template: UtPlan): TemplateResponse = TemplateResponse(
        id = template.id!!,
        name = template.templateName!!,
        objectives = template.objectives,
        material = template.material,
        exercises = support.exercisesOf(listOf(template.id!!))[template.id].orEmpty(),
        authorName = template.createdBy?.let { authorNames(listOf(template))[it] },
        authorId = template.createdBy,
    )

    private fun authorNames(templates: List<UtPlan>): Map<UUID, String> =
        coachRepository.findAllById(templates.mapNotNull { it.createdBy }.toSet()).associate { it.id!! to it.name }

    private companion object {
        const val MAX_NAME = 120
    }
}
