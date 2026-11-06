package pt.adcca.service

import java.time.LocalDate
import java.time.temporal.ChronoUnit
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.CoachSessionResponse
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.model.enums.TeamEventType
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.SessionAttendanceRepository
import pt.adcca.repository.TeamEventRepository
import pt.adcca.repository.TeamRepository

/** The coach's training sessions across their teams of the active season, for the home screen. */
@Service
class CoachSessionService(
    private val seasonRepository: SeasonRepository,
    private val teamRepository: TeamRepository,
    private val eventRepository: TeamEventRepository,
    private val attendanceRepository: SessionAttendanceRepository,
) {

    /** Sessions starting on [from] through [to], both days in Lisbon time, earliest first. */
    @Transactional(readOnly = true)
    fun sessions(coachId: UUID, from: LocalDate, to: LocalDate): List<CoachSessionResponse> {
        if (to.isBefore(from) || ChronoUnit.DAYS.between(from, to) >= MAX_DAYS) {
            throw BadRequestException(Messages.SESSIONS_RANGE_INVALID)
        }
        val season = seasonRepository.findByIsActiveTrue().orElse(null)?.name ?: return emptyList()
        val teams = teamRepository.findByCoachIdAndSeason(coachId, season)
        val start = from.atStartOfDay(CalendarRules.LISBON).toInstant()
        val end = to.plusDays(1).atStartOfDay(CalendarRules.LISBON).toInstant()

        val sessions = teams.distinctBy { it.id }.flatMap { team ->
            eventRepository
                .findByTeamIdAndStartsAtGreaterThanEqualAndStartsAtLessThanOrderByStartsAt(team.id!!, start, end)
                .filter { it.type == TeamEventType.TRAINING }
                .map { team to it }
        }
        val taken = attendanceRepository.findByEventIdIn(sessions.map { it.second.id!! }).map { it.eventId }.toSet()
        return sessions.sortedBy { it.second.startsAt }.map { (team, event) ->
            CoachSessionResponse(
                eventId = event.id!!,
                teamId = team.id!!,
                teamName = team.name,
                sport = team.activity.sport,
                level = team.activity.level,
                title = event.title,
                startsAt = event.startsAt,
                endsAt = event.endsAt,
                location = event.location ?: team.activity.location,
                attendanceTaken = event.id in taken,
            )
        }
    }

    private companion object {
        const val MAX_DAYS = 31L
    }
}
