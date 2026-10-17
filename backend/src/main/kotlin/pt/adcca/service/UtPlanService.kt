package pt.adcca.service

import java.util.UUID
import org.springframework.dao.OptimisticLockingFailureException
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.PlanResponse
import pt.adcca.controller.dto.SavePlanRequest
import pt.adcca.error.BadRequestException
import pt.adcca.error.ConflictException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Team
import pt.adcca.model.TeamEvent
import pt.adcca.model.UtPlan
import pt.adcca.model.enums.TeamEventType
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.TeamEventRepository
import pt.adcca.repository.TeamRepository
import pt.adcca.repository.UtPlanRepository

/** The plan of a training session: objectives, material, exercises in three parts, and the notes after. */
@Service
class UtPlanService(
    private val teamRepository: TeamRepository,
    private val eventRepository: TeamEventRepository,
    private val planRepository: UtPlanRepository,
    private val coachRepository: CoachRepository,
    private val support: UtPlanSupport,
) {

    @Transactional(readOnly = true)
    fun get(teamId: UUID, eventId: UUID, coachId: UUID): PlanResponse {
        accessibleTeam(teamId, coachId)
        val event = training(teamId, eventId)
        return planRepository.findByEventId(event.id!!)?.let { toResponse(it) } ?: EMPTY
    }

    @Transactional
    fun save(teamId: UUID, eventId: UUID, coachId: UUID, request: SavePlanRequest): PlanResponse {
        accessibleTeam(teamId, coachId)
        val event = training(teamId, eventId)
        val exercises = support.validated(request.exercises)
        val existing = planRepository.findByEventId(event.id!!)
        if (existing != null && existing.version != request.version) throw ConflictException(Messages.PLAN_STALE)
        val plan = existing ?: UtPlan(eventId = event.id, createdBy = coachId)
        plan.objectives = support.text(request.objectives, "objetivos")
        plan.material = support.text(request.material, "material")
        plan.observations = support.text(request.observations, "observações")
        plan.updatedBy = coachId
        try {
            planRepository.saveAndFlush(plan)
            support.replace(plan.id!!, exercises)
            planRepository.flush()
        } catch (e: OptimisticLockingFailureException) {
            throw ConflictException(Messages.PLAN_STALE).apply { initCause(e) }
        }
        return toResponse(plan)
    }

    @Transactional
    fun delete(teamId: UUID, eventId: UUID, coachId: UUID) {
        accessibleTeam(teamId, coachId)
        val event = training(teamId, eventId)
        planRepository.findByEventId(event.id!!)?.let { planRepository.delete(it) }
    }

    private fun toResponse(plan: UtPlan): PlanResponse {
        val exercises = support.exercisesOf(listOf(plan.id!!))[plan.id].orEmpty()
        return PlanResponse(
            exists = true,
            version = plan.version,
            objectives = plan.objectives,
            material = plan.material,
            observations = plan.observations,
            exercises = exercises,
            updatedByName = plan.updatedBy?.let { coachRepository.findById(it).orElse(null)?.name },
            updatedAt = plan.updatedAt,
        )
    }

    private fun training(teamId: UUID, eventId: UUID): TeamEvent {
        val event = eventRepository.findById(eventId).orElseThrow { NotFoundException(Messages.EVENT_NOT_FOUND) }
        if (event.teamId != teamId) throw NotFoundException(Messages.EVENT_NOT_FOUND)
        if (event.type != TeamEventType.TRAINING) throw BadRequestException(Messages.PLAN_ONLY_TRAINING)
        return event
    }

    private fun accessibleTeam(teamId: UUID, coachId: UUID): Team {
        val team = teamRepository.findByIdWithDetails(teamId)
            ?: throw NotFoundException(Messages.TEAM_NOT_FOUND.format(teamId))
        CoachTeamAccess.require(team, coachId)
        return team
    }

    private companion object {
        val EMPTY = PlanResponse(false, null, null, null, null, emptyList(), null, null)
    }
}
