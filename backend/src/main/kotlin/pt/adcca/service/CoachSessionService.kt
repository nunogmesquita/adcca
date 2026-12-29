package pt.adcca.service

import java.time.LocalDate
import java.time.temporal.ChronoUnit
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.CoachSessionGame
import pt.adcca.controller.dto.CoachSessionResponse
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.model.enums.GameStatus
import pt.adcca.model.enums.TeamEventType
import pt.adcca.repository.CallUpRepository
import pt.adcca.repository.GameDetailsRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.SessionAttendanceRepository
import pt.adcca.repository.TeamEventRepository
import pt.adcca.repository.TeamRepository
import pt.adcca.repository.findActiveName

/** The coach's events across their teams of the active season, for the home screen. */
@Service
class CoachSessionService(
    private val seasonRepository: SeasonRepository,
    private val teamRepository: TeamRepository,
    private val eventRepository: TeamEventRepository,
    private val attendanceRepository: SessionAttendanceRepository,
    private val gameDetailsRepository: GameDetailsRepository,
    private val callUpRepository: CallUpRepository,
) {

    /**
     * Events starting on [from] through [to], both days in Lisbon time, earliest first. A cancelled
     * game is left out; a postponed one stays on its date until a new one is set.
     */
    @Transactional(readOnly = true)
    fun sessions(coachId: UUID, from: LocalDate, to: LocalDate): List<CoachSessionResponse> {
        if (to.isBefore(from) || ChronoUnit.DAYS.between(from, to) >= MAX_DAYS) {
            throw BadRequestException(Messages.SESSIONS_RANGE_INVALID)
        }
        val season = seasonRepository.findActiveName() ?: return emptyList()
        val teams = teamRepository.findByCoachIdAndSeason(coachId, season)
        val start = from.atStartOfDay(CalendarRules.LISBON).toInstant()
        val end = to.plusDays(1).atStartOfDay(CalendarRules.LISBON).toInstant()

        val sessions = teams.distinctBy { it.id }.flatMap { team ->
            eventRepository
                .findByTeamIdAndStartsAtGreaterThanEqualAndStartsAtLessThanOrderByStartsAt(team.id!!, start, end)
                .map { team to it }
        }
        val ids = sessions.map { it.second.id!! }
        val taken = attendanceRepository.findByEventIdIn(ids).map { it.eventId }.toSet()
        val games = gameDetailsRepository.findByEventIdIn(ids).associateBy { it.eventId }
        val calledUp = callUpRepository.findByEventIdIn(games.keys)
            .filter { it.players.isNotEmpty() }
            .map { it.eventId }
            .toSet()
        val shown = sessions
            .filter { (_, event) -> games[event.id]?.status != GameStatus.CANCELLED }
            .sortedBy { it.second.startsAt }
        return shown.map { (team, event) ->
            CoachSessionResponse(
                eventId = event.id!!,
                teamId = team.id!!,
                teamName = team.name,
                sport = team.activity.sport,
                level = team.activity.level,
                type = event.type,
                title = event.title,
                startsAt = event.startsAt,
                endsAt = event.endsAt,
                location = event.location ?: team.activity.location,
                attendanceTaken = event.type == TeamEventType.TRAINING && event.id in taken,
                game = games[event.id]?.let { CoachSessionGame(it.opponent, it.homeAway, event.id in calledUp) },
            )
        }
    }

    private companion object {
        const val MAX_DAYS = 31L
    }
}
