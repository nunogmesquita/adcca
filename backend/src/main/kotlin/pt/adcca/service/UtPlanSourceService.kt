package pt.adcca.service

import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.ImportSourceResponse
import pt.adcca.controller.dto.PlanBaseResponse
import pt.adcca.controller.dto.PlannedTrainingResponse
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Team
import pt.adcca.model.enums.TeamEventType
import pt.adcca.model.roundedMinutes
import pt.adcca.repository.TeamEventRepository
import pt.adcca.repository.TeamRepository
import pt.adcca.repository.UtPlanRepository

/**
 * The planned trainings a coach can start another one from: any team of the same sport, of any season
 * and any coach, the team's own first. Only the plan travels: what was written after the training
 * (observations, minutes, what was not done) stays with it.
 */
@Service
class UtPlanSourceService(
    private val coachTeamAccess: CoachTeamAccess,
    private val teamRepository: TeamRepository,
    private val eventRepository: TeamEventRepository,
    private val planRepository: UtPlanRepository,
    private val support: UtPlanSupport,
    private val importSources: ImportSourceService,
) {

    @Transactional(readOnly = true)
    fun teams(teamId: UUID, coachId: UUID): List<ImportSourceResponse> {
        val team = accessibleTeam(teamId, coachId)
        val planned = planRepository.findTeamIdsWithPlan(importSources.candidateIds(team) + teamId)
        return importSources.list(planned).sortedByDescending { it.teamId == teamId }
    }

    @Transactional(readOnly = true)
    fun trainings(teamId: UUID, coachId: UUID, sourceTeamId: UUID): List<PlannedTrainingResponse> {
        val source = sourceOf(accessibleTeam(teamId, coachId), sourceTeamId)
        val events = eventRepository.findByTeamIdAndTypeOrderByStartsAt(source.id!!, TeamEventType.TRAINING)
        val numbers = CalendarRules.utNumbers(events)
        val plans = planRepository.findByEventIdIn(events.map { it.id!! }).associateBy { it.eventId }
        val exercises = support.contentsOf(plans.values.map { it.id!! })
        return events.asReversed().mapNotNull { event ->
            val plan = plans[event.id] ?: return@mapNotNull null
            val own = exercises[plan.id].orEmpty()
            PlannedTrainingResponse(
                eventId = event.id!!,
                startsAt = event.startsAt,
                utNumber = numbers[event.id],
                objectives = plan.goals.map { it.text }.ifEmpty { listOfNotNull(plan.objectives) },
                exerciseCount = own.size,
                totalMinutes = roundedMinutes(own.sumOf { (it.durationSeconds ?: 0) * (it.repetitions ?: 1) }),
            ).takeIf { own.isNotEmpty() || it.objectives.isNotEmpty() }
        }
    }

    @Transactional(readOnly = true)
    fun plan(teamId: UUID, coachId: UUID, sourceTeamId: UUID, eventId: UUID): PlanBaseResponse {
        val source = sourceOf(accessibleTeam(teamId, coachId), sourceTeamId)
        val event = eventRepository.findById(eventId).filter { it.teamId == source.id }
            .orElseThrow { NotFoundException(Messages.EVENT_NOT_FOUND) }
        val plan = planRepository.findByEventId(event.id!!) ?: throw NotFoundException(Messages.EVENT_NOT_FOUND)
        return PlanBaseResponse(
            objectives = plan.objectives,
            material = plan.material,
            goals = plan.goals,
            exercises = support.exercisesOf(listOf(plan.id!!))[plan.id].orEmpty().map { it.copy(notDone = false) },
        )
    }

    private fun sourceOf(team: Team, sourceTeamId: UUID): Team =
        if (sourceTeamId == team.id) team else importSources.source(team, sourceTeamId)

    private fun accessibleTeam(teamId: UUID, coachId: UUID): Team {
        val team = teamRepository.findByIdWithDetails(teamId)
            ?: throw NotFoundException(Messages.TEAM_NOT_FOUND.format(teamId))
        coachTeamAccess.requireFeature(team, coachId, Feature.PLANNING, TeamAccess.WRITE)
        return team
    }
}
