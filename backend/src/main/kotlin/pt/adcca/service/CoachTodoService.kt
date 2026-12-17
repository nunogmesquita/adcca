package pt.adcca.service

import java.time.Instant
import java.time.LocalDate
import java.time.temporal.ChronoUnit
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.CoachTodoResponse
import pt.adcca.model.Team
import pt.adcca.model.TeamEvent
import pt.adcca.model.enums.EmdStatus
import pt.adcca.model.enums.MeasurementKind
import pt.adcca.model.enums.Modelo2Status
import pt.adcca.model.enums.TeamEventType
import pt.adcca.repository.AthleteMeasurementRepository
import pt.adcca.repository.CallUpRepository
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.GameDetailsRepository
import pt.adcca.repository.GameEffortRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.SessionAttendanceRepository
import pt.adcca.repository.TeamEventRepository
import pt.adcca.repository.TeamRepository
import pt.adcca.repository.TeamSeasonRepository
import pt.adcca.repository.TrainingBlockRepository

/**
 * What a coach should look at today, worked out live from the data: nothing is stored or sent. It
 * covers the coach's teams of the active season, and the coach themselves.
 */
@Service
class CoachTodoService(
    private val coachRepository: CoachRepository,
    private val seasonRepository: SeasonRepository,
    private val teamRepository: TeamRepository,
    private val eventRepository: TeamEventRepository,
    private val attendanceRepository: SessionAttendanceRepository,
    private val callUpRepository: CallUpRepository,
    private val gameDetailsRepository: GameDetailsRepository,
    private val squadService: CoachSquadService,
    private val injuryService: InjuryService,
    private val blockRepository: TrainingBlockRepository,
    private val teamSeasonRepository: TeamSeasonRepository,
    private val measurementRepository: AthleteMeasurementRepository,
    private val effortRepository: GameEffortRepository,
    private val emdService: EmdService,
    private val modelo2Service: Modelo2Service,
) {

    @Transactional(readOnly = true)
    fun todos(coachId: UUID, now: Instant = Instant.now()): List<CoachTodoResponse> {
        val coach = coachRepository.findById(coachId).orElseThrow()
        val season = seasonRepository.findByIsActiveTrue().orElse(null)?.name
        val teams = if (season == null) emptyList() else teamRepository.findByCoachIdAndSeason(coachId, season)
        return teams.sortedBy { it.name }.flatMap { team -> teamTodos(team, now) } +
            coachTodos(coach.profileCompletedAt != null)
    }

    private fun teamTodos(team: Team, now: Instant): List<CoachTodoResponse> {
        val events = eventRepository.findByTeamIdOrderByStartsAt(team.id!!)
        return eventTodos(team, events, now) + effortTodos(team, events, now) + athleteTodos(team) +
            planTodos(team, now) + growthTodos(team, now) + emdTodos(team) + modelo2Todos(team)
    }

    /**
     * A game not recorded live has its effort typed after it: a nudge for a game of the last week
     * that had a call-up and has no effort yet. Live games ask for it on their stats page.
     */
    private fun effortTodos(team: Team, events: List<TeamEvent>, now: Instant): List<CoachTodoResponse> {
        val features = TeamFeatures.of(team)
        if (!features.games || features.liveGame) return emptyList()
        val since = now.minus(CALL_UP_DAYS, ChronoUnit.DAYS)
        val games = events.filter { it.type == TeamEventType.GAME && it.endsAt < now && it.endsAt >= since }
        if (games.isEmpty()) return emptyList()
        val ids = games.map { it.id!! }
        val calledUp = callUpRepository.findByEventIdIn(ids)
            .filter { it.players.isNotEmpty() }
            .map { it.eventId }
            .toSet()
        val withEffort = effortRepository.findByIdEventIdIn(ids).map { it.id.eventId }.toSet()
        return games
            .filter { it.id in calledUp && it.id !in withEffort }
            .map { todo(TodoType.EFFORT_MISSING, team, it) }
    }

    /** Players who still need a valid exame médico desportivo, for the teams that ask for one. */
    private fun emdTodos(team: Team): List<CoachTodoResponse> {
        if (!TeamFeatures.of(team).emd) return emptyList()
        val squad = squadService.activeSquad(team).map { it.athlete.id!! }
        val due = emdService.statuses(squad).count { it.value != EmdStatus.DONE }
        if (due == 0) return emptyList()
        return listOf(CoachTodoResponse(TodoType.EMD_DUE.name, team.id, team.name, detail = due.toString()))
    }

    /** Futsal players whose Modelo 2 is still to hand in this season. */
    private fun modelo2Todos(team: Team): List<CoachTodoResponse> {
        if (!SportRules.needsModelo2(team.activity.sport)) return emptyList()
        val squad = squadService.activeSquad(team).map { it.athlete.id!! }
        val due = modelo2Service.statuses(squad).count { it.value != Modelo2Status.DELIVERED }
        if (due == 0) return emptyList()
        return listOf(CoachTodoResponse(TodoType.MODELO2_DUE.name, team.id, team.name, detail = due.toString()))
    }

    /** From U13 a team plans in blocks: a nudge when this week has none, never a block on saving. */
    private fun planTodos(team: Team, now: Instant): List<CoachTodoResponse> {
        if (TeamFeatures.of(team).planning != PlanningNeed.REQUIRED) return emptyList()
        val today = LocalDate.ofInstant(now, CalendarRules.LISBON)
        val season = teamSeasonRepository.findByTeamId(team.id!!)
        val (start, end) = season?.let { it.trainingStart to it.trainingEnd }
            ?: CalendarRules.trainingPeriodOf(team.activity.season, team.activity.startDate)
        val covered = blockRepository.existsByTeamIdAndStartsOnLessThanEqualAndEndsOnGreaterThanEqual(
            team.id!!,
            today,
            today,
        )
        if (today.isBefore(start) || today.isAfter(end) || covered) return emptyList()
        return listOf(CoachTodoResponse(TodoType.PLAN_MISSING.name, team.id, team.name, date = today))
    }

    /** Height and weight every three months: a nudge while an athlete has no recent reading. */
    private fun growthTodos(team: Team, now: Instant): List<CoachTodoResponse> {
        if (!TeamFeatures.of(team).growth) return emptyList()
        val squad = squadService.activeSquad(team).map { it.athlete.id!! }
        val athletes = squad.toSet()
        val today = LocalDate.ofInstant(now, CalendarRules.LISBON)
        val measured = measurementRepository.findByAthleteIdIn(athletes)
            .filter { it.kind == MeasurementKind.HEIGHT && it.measuredOn > today.minusDays(GROWTH_DAYS) }
            .map { it.athleteId }.toSet()
        val due = athletes - measured
        if (due.isEmpty()) return emptyList()
        return listOf(CoachTodoResponse(TodoType.GROWTH_DUE.name, team.id, team.name, detail = due.size.toString()))
    }

    private fun eventTodos(team: Team, events: List<TeamEvent>, now: Instant): List<CoachTodoResponse> {
        val recent = now.minus(RECENT_DAYS, ChronoUnit.DAYS)
        val trainings = events.filter { it.type == TeamEventType.TRAINING && it.endsAt < now && it.startsAt >= recent }
        val recorded = attendanceRepository.findByEventIdIn(trainings.map { it.id!! }).map { it.eventId }.toSet()
        val games = events.filter { it.type == TeamEventType.GAME }
        val gameIds = games.map { it.id!! }
        val calledUp = callUpRepository.findByEventIdIn(gameIds).map { it.eventId }.toSet()
        val results = gameDetailsRepository.findByEventIdIn(gameIds).associateBy { it.eventId }

        val noAttendance = trainings.filter { it.id !in recorded }
            .map { todo(TodoType.ATTENDANCE_MISSING, team, it) }
        val noCallUp = games.filter { it.startsAt >= now && it.startsAt < now.plus(CALL_UP_DAYS, ChronoUnit.DAYS) }
            .filter { it.id !in calledUp }.map { todo(TodoType.CALL_UP_MISSING, team, it) }
        val noResult = games.filter { it.endsAt < now && it.startsAt >= recent }
            .filter { results[it.id]?.goalsFor == null }.map { todo(TodoType.RESULT_MISSING, team, it) }
        return noAttendance + noCallUp + noResult
    }

    private fun todo(type: TodoType, team: Team, event: TeamEvent) = CoachTodoResponse(
        type = type.name,
        teamId = team.id,
        teamName = team.name,
        eventId = event.id,
        date = LocalDate.ofInstant(event.startsAt, CalendarRules.LISBON),
    )

    private fun athleteTodos(team: Team): List<CoachTodoResponse> {
        val squad = squadService.activeSquad(team)
        val ids = squad.map { it.athlete.id!! }
        val injured = injuryService.open(ids)
        return squad.sortedBy { it.athlete.name }.mapNotNull { member ->
            val id = member.athlete.id!!
            injured[id]?.let {
                CoachTodoResponse(
                    TodoType.INJURY_OPEN.name,
                    team.id,
                    team.name,
                    athleteId = id,
                    athleteName = member.athlete.name,
                    date = it.startedOn,
                )
            }
        }
    }

    private fun coachTodos(profileComplete: Boolean) =
        listOfNotNull(if (profileComplete) null else CoachTodoResponse(TodoType.PROFILE_INCOMPLETE.name))

    private enum class TodoType {
        ATTENDANCE_MISSING,
        CALL_UP_MISSING,
        RESULT_MISSING,
        EFFORT_MISSING,
        INJURY_OPEN,
        PLAN_MISSING,
        GROWTH_DUE,
        EMD_DUE,
        MODELO2_DUE,
        PROFILE_INCOMPLETE,
    }

    private companion object {
        const val RECENT_DAYS = 60L
        const val CALL_UP_DAYS = 7L
        const val GROWTH_DAYS = 92L
    }
}
