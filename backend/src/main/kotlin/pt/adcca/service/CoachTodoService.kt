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
import pt.adcca.model.enums.TeamEventType
import pt.adcca.repository.CallUpRepository
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.GameDetailsRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.SessionAttendanceRepository
import pt.adcca.repository.TeamEventRepository
import pt.adcca.repository.TeamRepository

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
    private val consentService: PhysicalConsentService,
    private val reportService: PhysicalReportService,
) {

    @Transactional(readOnly = true)
    fun todos(coachId: UUID, now: Instant = Instant.now()): List<CoachTodoResponse> {
        val coach = coachRepository.findById(coachId).orElseThrow()
        val season = seasonRepository.findByIsActiveTrue().orElse(null)?.name
        val teams = if (season == null) emptyList() else teamRepository.findByCoachIdAndSeason(coachId, season)
        val today = LocalDate.ofInstant(now, CalendarRules.LISBON)
        return teams.sortedBy { it.name }.flatMap { team -> teamTodos(team, now) } +
            coachTodos(coach.tptdValidUntil, coach.uefaValidUntil, coach.profileCompletedAt != null, today)
    }

    private fun teamTodos(team: Team, now: Instant): List<CoachTodoResponse> {
        val events = eventRepository.findByTeamIdOrderByStartsAt(team.id!!)
        return eventTodos(team, events, now) + athleteTodos(team)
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
        val consent = consentService.grantedFor(ids)
        return squad.sortedBy { it.athlete.name }.flatMap { member ->
            val id = member.athlete.id!!
            val injury = injured[id]?.let {
                CoachTodoResponse(
                    TodoType.INJURY_OPEN.name,
                    team.id,
                    team.name,
                    athleteId = id,
                    athleteName = member.athlete.name,
                    date = it.startedOn,
                )
            }
            val flag = if (consent[id] == true) reportService.report(id, HistoryScope.ALL).load?.flag else null
            val load = flag?.takeIf { it == LoadFlag.HIGH.name || it == LoadFlag.LOW.name }?.let {
                CoachTodoResponse(
                    TodoType.LOAD_FLAG.name,
                    team.id,
                    team.name,
                    athleteId = id,
                    athleteName = member.athlete.name,
                    detail = it,
                )
            }
            listOfNotNull(injury, load)
        }
    }

    private fun coachTodos(tptd: LocalDate?, uefa: LocalDate?, profileComplete: Boolean, today: LocalDate) =
        listOfNotNull(
            licence("TPTD", tptd, today),
            licence("UEFA", uefa, today),
            if (profileComplete) null else CoachTodoResponse(TodoType.PROFILE_INCOMPLETE.name),
        )

    /** A licence that expires within 30 days, or already has. */
    private fun licence(name: String, validUntil: LocalDate?, today: LocalDate): CoachTodoResponse? =
        validUntil?.takeIf { !it.isAfter(today.plusDays(LICENCE_DAYS)) }
            ?.let { CoachTodoResponse(TodoType.LICENCE_EXPIRING.name, date = it, detail = name) }

    private enum class TodoType {
        ATTENDANCE_MISSING, CALL_UP_MISSING, RESULT_MISSING, INJURY_OPEN, LOAD_FLAG, LICENCE_EXPIRING,
        PROFILE_INCOMPLETE,
    }

    private companion object {
        const val RECENT_DAYS = 60L
        const val CALL_UP_DAYS = 7L
        const val LICENCE_DAYS = 30L
    }
}
