package pt.adcca.service

import java.time.Duration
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
import pt.adcca.model.enums.GameStatus
import pt.adcca.model.enums.LiveState
import pt.adcca.model.enums.Modelo2Status
import pt.adcca.model.enums.TeamEventType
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
    private val squadService: CoachSquadService,
    private val injuryService: InjuryService,
    private val blockRepository: TrainingBlockRepository,
    private val teamSeasonRepository: TeamSeasonRepository,
    private val emdService: EmdService,
    private val modelo2Service: Modelo2Service,
    private val gameDetailsRepository: GameDetailsRepository,
    private val callUpRepository: CallUpRepository,
    private val effortRepository: GameEffortRepository,
    private val gameExtrasService: GameExtrasService,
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
        return gameTodos(team, events, now) + attendanceTodos(team, events, now) + athleteTodos(team) +
            planTodos(team, now) + emdTodos(team) + modelo2Todos(team)
    }

    /**
     * Games: a call-up still to make within a week, efforts to fill after a recent game, a live game
     * left open long after kickoff, and players hurt in a live game whose injury is not recorded.
     */
    private fun gameTodos(team: Team, events: List<TeamEvent>, now: Instant): List<CoachTodoResponse> {
        val features = TeamFeatures.of(team)
        if (!features.games) return emptyList()
        val games = events.filter { it.type == TeamEventType.GAME }
        val details = gameDetailsRepository.findByEventIdIn(games.mapNotNull { it.id })
            .filter { it.status == GameStatus.SCHEDULED }
            .associateBy { it.eventId }
        val scheduled = games.filter { it.id in details }
        val callUps = callUpRepository.findByEventIdIn(scheduled.mapNotNull { it.id }).associateBy { it.eventId }

        val soon = scheduled.filter { it.startsAt > now && it.startsAt < now.plus(CALL_UP_DAYS, ChronoUnit.DAYS) }
            .filter { callUps[it.id]?.players.isNullOrEmpty() }
            .map { gameTodo(TodoType.CALLUP_MISSING, team, it, details.getValue(it.id!!).opponent) }

        val since = now.minus(EFFORT_DAYS, ChronoUnit.DAYS)
        val recent = scheduled.filter {
            it.endsAt < now && it.startsAt >= since && !callUps[it.id]?.players.isNullOrEmpty()
        }
        val rated = effortRepository.findByIdEventIdIn(recent.mapNotNull { it.id }).map { it.id.eventId }.toSet()
        val efforts = recent.filter { it.id !in rated }
            .map { gameTodo(TodoType.EFFORT_MISSING, team, it, details.getValue(it.id!!).opponent) }

        val stillLive = scheduled.filter {
            details.getValue(it.id!!).liveState == LiveState.IN_PROGRESS && it.startsAt.plus(LIVE_FOR) < now
        }.map { gameTodo(TodoType.GAME_STILL_LIVE, team, it, details.getValue(it.id!!).opponent) }

        val hurt = if (!features.liveGame) {
            emptyList()
        } else {
            gameExtrasService.injuriesToRecordOf(team.id!!).map {
                CoachTodoResponse(
                    TodoType.INJURY_TO_RECORD.name,
                    team.id,
                    team.name,
                    eventId = it.eventId,
                    athleteId = it.athleteId,
                    athleteName = it.athleteName,
                    date = LocalDate.ofInstant(it.startsAt, CalendarRules.LISBON),
                    detail = it.opponent,
                )
            }
        }
        return stillLive + hurt + soon + efforts
    }

    private fun gameTodo(type: TodoType, team: Team, game: TeamEvent, opponent: String) =
        todo(type, team, game).copy(detail = opponent)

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

    /** Trainings of the last two months that ended without attendance. */
    private fun attendanceTodos(team: Team, events: List<TeamEvent>, now: Instant): List<CoachTodoResponse> {
        val recent = now.minus(RECENT_DAYS, ChronoUnit.DAYS)
        val trainings = events.filter { it.type == TeamEventType.TRAINING && it.endsAt < now && it.startsAt >= recent }
        val recorded = attendanceRepository.findByEventIdIn(trainings.map { it.id!! }).map { it.eventId }.toSet()
        return trainings.filter { it.id !in recorded }.map { todo(TodoType.ATTENDANCE_MISSING, team, it) }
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
        INJURY_OPEN,
        PLAN_MISSING,
        EMD_DUE,
        MODELO2_DUE,
        PROFILE_INCOMPLETE,
        CALLUP_MISSING,
        EFFORT_MISSING,
        GAME_STILL_LIVE,
        INJURY_TO_RECORD,
    }

    private companion object {
        const val RECENT_DAYS = 60L
        const val CALL_UP_DAYS = 7L
        const val EFFORT_DAYS = 14L
        val LIVE_FOR: Duration = Duration.ofMinutes(150)
    }
}
