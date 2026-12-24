package pt.adcca.service

import java.time.Clock
import java.time.Instant
import java.time.LocalDate
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.AdminTrainingResponse
import pt.adcca.controller.dto.AttendanceCount
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Team
import pt.adcca.model.TeamEvent
import pt.adcca.model.enums.TeamEventType
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.SessionAttendanceRepository
import pt.adcca.repository.TeamEventRepository
import pt.adcca.repository.TeamRepository

/** The trainings of every team of the active season, for the admin to follow their attendance. */
@Service
class AdminAttendanceService(
    private val seasonRepository: SeasonRepository,
    private val teamRepository: TeamRepository,
    private val eventRepository: TeamEventRepository,
    private val attendanceRepository: SessionAttendanceRepository,
    private val clock: Clock,
) {

    /** Every team's trainings between two days, both included, earliest first. */
    @Transactional(readOnly = true)
    fun between(from: LocalDate, to: LocalDate): List<AdminTrainingResponse> {
        if (to.isBefore(from) || from.plusDays(MAX_DAYS).isBefore(to)) {
            throw BadRequestException(Messages.CALENDAR_RANGE.format(MAX_DAYS))
        }
        val teams = activeTeams()
        if (teams.isEmpty()) return emptyList()
        val events = eventRepository.findByTypeAndTeamIdInAndStartsAtGreaterThanEqualAndStartsAtLessThanOrderByStartsAt(
            TeamEventType.TRAINING,
            teams.keys,
            startOf(from),
            startOf(to.plusDays(1)),
        )
        val counts = AttendanceRules.counts(attendanceRepository.findByEventIdIn(events.mapNotNull { it.id }))
        return events.map { response(teams.getValue(it.teamId), it, counts[it.id]) }
            .sortedWith(compareBy({ it.startsAt }, { it.teamName }))
    }

    /** The trainings up to today that nobody marked, latest first. */
    @Transactional(readOnly = true)
    fun missing(): List<AdminTrainingResponse> {
        val teams = activeTeams()
        if (teams.isEmpty()) return emptyList()
        val today = LocalDate.ofInstant(clock.instant(), CalendarRules.LISBON)
        return eventRepository.findTrainingsWithoutAttendance(teams.keys, startOf(today.plusDays(1)))
            .map { response(teams.getValue(it.teamId), it, null) }
            .sortedWith(compareByDescending<AdminTrainingResponse> { it.startsAt }.thenBy { it.teamName })
    }

    @Transactional(readOnly = true)
    fun training(teamId: UUID, eventId: UUID): AdminTrainingResponse {
        val event = eventRepository.findById(eventId).orElse(null)
            ?.takeIf { it.teamId == teamId && it.type == TeamEventType.TRAINING }
            ?: throw NotFoundException(Messages.EVENT_NOT_FOUND)
        val team = teamRepository.findByIdWithDetails(teamId)
            ?: throw NotFoundException(Messages.TEAM_NOT_FOUND.format(teamId))
        return response(team, event, AttendanceRules.counts(attendanceRepository.findByEventId(eventId))[eventId])
    }

    private fun activeTeams(): Map<UUID, Team> {
        val season = seasonRepository.findByIsActiveTrue().orElse(null) ?: return emptyMap()
        return teamRepository.findBySeason(season.name).associateBy { it.id!! }
    }

    private fun response(team: Team, event: TeamEvent, attendance: AttendanceCount?) = AdminTrainingResponse(
        eventId = event.id!!,
        teamId = team.id!!,
        teamName = team.name,
        sport = team.activity.sport,
        startsAt = event.startsAt,
        endsAt = event.endsAt,
        location = event.location,
        attendance = attendance,
    )

    private fun startOf(day: LocalDate): Instant = day.atStartOfDay(CalendarRules.LISBON).toInstant()

    private companion object {
        const val MAX_DAYS = 31L
    }
}
