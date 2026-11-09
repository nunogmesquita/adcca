package pt.adcca.service

import java.time.DayOfWeek
import java.time.LocalDate
import java.time.temporal.TemporalAdjusters
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.GameLogisticsRequest
import pt.adcca.controller.dto.SaveWeekPlanRequest
import pt.adcca.controller.dto.WeekPlanResponse
import pt.adcca.controller.dto.WeekSessionResponse
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.TeamWeekPlan
import pt.adcca.model.UtPlan
import pt.adcca.model.enums.TeamEventType
import pt.adcca.repository.GameDetailsRepository
import pt.adcca.repository.TeamEventRepository
import pt.adcca.repository.TeamRepository
import pt.adcca.repository.TeamWeekPlanRepository
import pt.adcca.repository.UtPlanExerciseRepository
import pt.adcca.repository.UtPlanRepository

/** A team's week: the objectives picked from the block, and each training summarised from its plan. */
@Service
class WeekPlanService(
    private val teamRepository: TeamRepository,
    private val weekRepository: TeamWeekPlanRepository,
    private val eventRepository: TeamEventRepository,
    private val planRepository: UtPlanRepository,
    private val exerciseRepository: UtPlanExerciseRepository,
    private val gameRepository: GameDetailsRepository,
) {

    @Transactional(readOnly = true)
    fun week(teamId: UUID, coachId: UUID, day: LocalDate): WeekPlanResponse {
        requireAccess(teamId, coachId)
        return response(teamId, mondayOf(day))
    }

    @Transactional
    fun save(teamId: UUID, coachId: UUID, day: LocalDate, request: SaveWeekPlanRequest): WeekPlanResponse {
        requireAccess(teamId, coachId)
        val monday = mondayOf(day)
        val objectives = request.objectives.orEmpty().map { it.trim() }.filter { it.isNotEmpty() }
        if (objectives.any { it.length > MAX_OBJECTIVE_LENGTH }) {
            throw BadRequestException(Messages.WEEK_OBJECTIVE_TOO_LONG)
        }
        val week = weekRepository.findByTeamIdAndWeekStart(teamId, monday) ?: TeamWeekPlan(teamId, monday)
        week.objectives = objectives
        week.lastGameNotes = request.lastGameNotes?.trim()?.ifEmpty { null }
        week.opponentNotes = request.opponentNotes?.trim()?.ifEmpty { null }
        weekRepository.save(week)
        return response(teamId, monday)
    }

    @Transactional
    fun saveLogistics(teamId: UUID, coachId: UUID, eventId: UUID, request: GameLogisticsRequest) {
        requireAccess(teamId, coachId)
        val event = eventRepository.findById(eventId).filter { it.teamId == teamId }
            .orElseThrow { NotFoundException(Messages.EVENT_NOT_FOUND) }
        val game = gameRepository.findByEventId(event.id!!)
            ?: throw NotFoundException(Messages.EVENT_NOT_FOUND)
        game.travel = request.travel?.trim()?.ifEmpty { null }
        game.trainsOnDay = request.trainsOnDay
        game.meal = request.meal?.trim()?.ifEmpty { null }
        game.plannedTactic = request.plannedTactic?.trim()?.ifEmpty { null }
    }

    private fun response(teamId: UUID, monday: LocalDate): WeekPlanResponse {
        val week = weekRepository.findByTeamIdAndWeekStart(teamId, monday)
        return WeekPlanResponse(
            weekStart = monday,
            objectives = week?.objectives.orEmpty(),
            lastGameNotes = week?.lastGameNotes,
            opponentNotes = week?.opponentNotes,
            sessions = sessions(teamId, monday),
        )
    }

    private fun sessions(teamId: UUID, monday: LocalDate): List<WeekSessionResponse> {
        val trainings = eventRepository
            .findByTeamIdAndStartsAtGreaterThanEqualAndStartsAtLessThanOrderByStartsAt(
                teamId,
                monday.atStartOfDay(CalendarRules.LISBON).toInstant(),
                monday.plusDays(DAYS_IN_WEEK).atStartOfDay(CalendarRules.LISBON).toInstant(),
            )
            .filter { it.type == TeamEventType.TRAINING }
        val plans = planRepository.findByEventIdIn(trainings.map { it.id!! })
        val exercises = exerciseRepository.findByPlanIdInOrderByPosition(plans.map { it.id!! })
            .groupBy { it.planId }
        return plans.map { plan ->
            WeekSessionResponse(
                eventId = plan.eventId!!,
                goals = plan.goals,
                parts = exercises[plan.id].orEmpty().filter { !it.notDone }
                    .groupBy({ it.content.part.name }) { it.content.name },
                plannedLoad = plan.plannedLoad(),
            )
        }
    }

    private fun UtPlan.plannedLoad(): Int? {
        val rpe = plannedRpe ?: return null
        val minutes = plannedMinutes ?: return null
        return rpe * minutes
    }

    private fun mondayOf(day: LocalDate) = day.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY))

    private fun requireAccess(teamId: UUID, coachId: UUID) {
        val team = teamRepository.findByIdWithDetails(teamId)
            ?: throw NotFoundException(Messages.TEAM_NOT_FOUND.format(teamId))
        CoachTeamAccess.requireFeature(team, coachId, Feature.PLANNING)
    }

    private companion object {
        const val DAYS_IN_WEEK = 7L
        const val MAX_OBJECTIVE_LENGTH = 2000
    }
}
