package pt.adcca.service

import java.time.Instant
import java.util.UUID
import org.springframework.dao.OptimisticLockingFailureException
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.PlanExerciseResponse
import pt.adcca.controller.dto.PlanResponse
import pt.adcca.controller.dto.SavePlanRequest
import pt.adcca.error.BadRequestException
import pt.adcca.error.ConflictException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Team
import pt.adcca.model.TeamEvent
import pt.adcca.model.UtGoal
import pt.adcca.model.UtPlan
import pt.adcca.model.enums.TeamEventType
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.TeamEventRepository
import pt.adcca.repository.TeamRepository
import pt.adcca.repository.UtPlanRepository

/** The plan of a training session: objectives, material, exercises in three parts, and the notes after. */
@Service
class UtPlanService(
    private val coachTeamAccess: CoachTeamAccess,
    private val teamRepository: TeamRepository,
    private val eventRepository: TeamEventRepository,
    private val planRepository: UtPlanRepository,
    private val coachRepository: CoachRepository,
    private val support: UtPlanSupport,
    private val referencialService: ReferencialService,
) {

    @Transactional(readOnly = true)
    fun get(teamId: UUID, eventId: UUID, coachId: UUID): PlanResponse {
        accessibleTeam(teamId, coachId, TeamAccess.READ)
        val event = training(teamId, eventId)
        return planRepository.findByEventId(event.id!!)?.let { toResponse(it) }
            ?: EMPTY.copy(splitGoalkeepers = planRepository.lastSplitGoalkeepers(teamId) ?: true)
    }

    /** The saved plans of these trainings, for an admin, who has no coach record. */
    @Transactional(readOnly = true)
    fun plansAsAdmin(eventIds: Collection<UUID>): Map<UUID, PlanResponse> {
        val plans = planRepository.findByEventIdIn(eventIds)
        val exercises = support.exercisesOf(plans.map { it.id!! })
        return plans.associate { it.eventId to toResponse(it, exercises[it.id].orEmpty()) }
    }

    @Transactional
    fun save(teamId: UUID, eventId: UUID, coachId: UUID, request: SavePlanRequest): PlanResponse {
        accessibleTeam(teamId, coachId, TeamAccess.WRITE)
        val event = training(teamId, eventId)
        val exercises = support.validated(request.exercises)
        val existing = planRepository.findByEventId(event.id!!)
        if (existing != null && existing.version != request.version) throw ConflictException(Messages.PLAN_STALE)
        val plan = existing ?: UtPlan(
            eventId = event.id!!,
            createdBy = coachId,
            splitGoalkeepers = planRepository.lastSplitGoalkeepers(teamId) ?: true,
        )
        plan.objectives = support.text(request.objectives, "objetivos")
        plan.material = support.text(request.material, "material")
        plan.observations = support.text(request.observations, "observações")
        plan.updatedBy = coachId
        applyForm(plan, request)
        // A change of exercises only moves the version too, so another open page cannot save over it.
        plan.updatedAt = Instant.now()
        try {
            planRepository.saveAndFlush(plan)
            support.replace(plan.id!!, exercises)
            planRepository.flush()
        } catch (e: OptimisticLockingFailureException) {
            throw ConflictException(Messages.PLAN_STALE).apply { initCause(e) }
        }
        return toResponse(plan)
    }

    /** An older page leaves these out: what it doesn't send stays as it was. */
    private fun applyForm(plan: UtPlan, request: SavePlanRequest) {
        request.goals?.let { plan.goals = checkedGoals(it) }
        request.splitGoalkeepers?.let { plan.splitGoalkeepers = it }
        // The page that sends goals sends the minutes too: none means they were cleared.
        val minutes = inRange(request.actualMinutes, 1..MAX_MINUTES)
        if (minutes != null || request.goals != null) plan.actualMinutes = minutes
        plan.physicalEmphasis = request.physicalEmphasis?.trim()?.take(MAX_EMPHASIS)?.ifEmpty { null }
            ?: plan.physicalEmphasis
        request.review?.let {
            listOf(it.enjoyed, it.improved, it.playerObjectives, it.sessionObjectives).forEach { answer ->
                inRange(answer, 1..MAX_REVIEW)
            }
            plan.review = it
        }
    }

    private fun checkedGoals(goals: List<UtGoal>): List<UtGoal> {
        val cleaned = goals.map { it.copy(text = it.text.trim()) }.filter { it.text.isNotEmpty() }
        val known = referencialService.referencial().principles.map { it.code }.toSet()
        val invalid = cleaned.size > MAX_GOALS ||
            cleaned.any { it.text.length > MAX_GOAL_LENGTH || (it.principle != null && it.principle !in known) }
        if (invalid) throw BadRequestException(Messages.PLAN_GOALS_INVALID)
        return cleaned
    }

    private fun inRange(value: Int?, range: IntRange): Int? {
        if (value != null && value !in range) throw BadRequestException(Messages.PLAN_DOSE_INVALID)
        return value
    }

    @Transactional
    fun delete(teamId: UUID, eventId: UUID, coachId: UUID) {
        accessibleTeam(teamId, coachId, TeamAccess.WRITE)
        val event = training(teamId, eventId)
        planRepository.findByEventId(event.id!!)?.let { planRepository.delete(it) }
    }

    private fun toResponse(plan: UtPlan): PlanResponse =
        toResponse(plan, support.exercisesOf(listOf(plan.id!!))[plan.id].orEmpty())

    private fun toResponse(plan: UtPlan, exercises: List<PlanExerciseResponse>): PlanResponse =
        PlanResponse(
            exists = true,
            version = plan.version,
            objectives = plan.objectives,
            material = plan.material,
            observations = plan.observations,
            exercises = exercises,
            updatedByName = plan.updatedBy?.let { coachRepository.findById(it).orElse(null)?.name },
            updatedAt = plan.updatedAt,
            goals = plan.goals,
            physicalEmphasis = plan.physicalEmphasis,
            actualMinutes = plan.actualMinutes,
            review = plan.review,
            splitGoalkeepers = plan.splitGoalkeepers,
        )

    private fun training(teamId: UUID, eventId: UUID): TeamEvent {
        val event = eventRepository.findById(eventId).orElseThrow { NotFoundException(Messages.EVENT_NOT_FOUND) }
        if (event.teamId != teamId) throw NotFoundException(Messages.EVENT_NOT_FOUND)
        if (event.type != TeamEventType.TRAINING) throw BadRequestException(Messages.PLAN_ONLY_TRAINING)
        return event
    }

    private fun accessibleTeam(teamId: UUID, coachId: UUID, access: TeamAccess): Team {
        val team = teamRepository.findByIdWithDetails(teamId)
            ?: throw NotFoundException(Messages.TEAM_NOT_FOUND.format(teamId))
        coachTeamAccess.requireFeature(team, coachId, Feature.PLANNING, access)
        return team
    }

    private companion object {
        val EMPTY = PlanResponse(false, null, null, null, null, emptyList(), null, null)
        const val MAX_GOALS = 3
        const val MAX_GOAL_LENGTH = 4000
        const val MAX_MINUTES = 300
        const val MAX_EMPHASIS = 60
        const val MAX_REVIEW = 5
    }
}
