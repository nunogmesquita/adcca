package pt.adcca.service

import java.time.Duration
import java.time.Instant
import java.time.LocalDate
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.AdminGameResponse
import pt.adcca.controller.dto.GameAtStakeResponse
import pt.adcca.controller.dto.GameResultMissingNotification
import pt.adcca.controller.dto.GameTeamResponse
import pt.adcca.controller.dto.TeamEventRequest
import pt.adcca.controller.dto.TeamEventResponse
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Team
import pt.adcca.model.TeamEvent
import pt.adcca.model.enums.GameStatus
import pt.adcca.model.enums.TeamEventType
import pt.adcca.repository.CallUpRepository
import pt.adcca.repository.GameDetailsRepository
import pt.adcca.repository.GameEffortRepository
import pt.adcca.repository.GameEventRepository
import pt.adcca.repository.MediaLinkRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.TeamEventRepository
import pt.adcca.repository.TeamRepository
import pt.adcca.service.TeamCalendarService.Companion.toResponse

/**
 * The admin's side of games: loading a team's season and typing weekend scores across every team.
 * Saving goes through [TeamCalendarService], so admin and coach games follow the same rules.
 */
@Service
class AdminGamesService(
    private val teamRepository: TeamRepository,
    private val eventRepository: TeamEventRepository,
    private val calendarService: TeamCalendarService,
    private val gameDetailsService: GameDetailsService,
    private val callUpRepository: CallUpRepository,
    private val gameEventRepository: GameEventRepository,
    private val effortRepository: GameEffortRepository,
    private val mediaRepository: MediaLinkRepository,
    private val seasonRepository: SeasonRepository,
    private val detailsRepository: GameDetailsRepository,
) {

    /** The teams of a season that play games: Futsal and Voleibol. */
    @Transactional(readOnly = true)
    fun teams(season: String): List<GameTeamResponse> =
        teamsOf(season).map {
            GameTeamResponse(it.id!!, it.name, it.activity.sport, it.activity.level, it.coaches.map { c -> c.name })
        }

    /** Every game of one team, in date order. */
    @Transactional(readOnly = true)
    fun seasonGames(teamId: UUID): List<AdminGameResponse> {
        val team = team(teamId)
        val events = eventRepository.findByTeamIdAndTypeOrderByStartsAt(teamId, TeamEventType.GAME)
        return responses(events, mapOf(teamId to team))
    }

    /** The games of every team of the season between two days, both included. */
    @Transactional(readOnly = true)
    fun between(season: String, from: LocalDate, to: LocalDate): List<AdminGameResponse> {
        if (to.isBefore(from) || from.plusDays(MAX_DAYS).isBefore(to)) {
            throw BadRequestException(Messages.CALENDAR_RANGE.format(MAX_DAYS))
        }
        val teams = teamsOf(season).associateBy { it.id!! }
        if (teams.isEmpty()) return emptyList()
        val events = eventRepository.findByTypeAndTeamIdInAndStartsAtGreaterThanEqualAndStartsAtLessThanOrderByStartsAt(
            TeamEventType.GAME,
            teams.keys,
            startOf(from),
            startOf(to.plusDays(1)),
        )
        return responses(events, teams)
    }

    @Transactional
    fun create(teamId: UUID, request: TeamEventRequest): AdminGameResponse =
        wrap(team(teamId), calendarService.createAsAdmin(teamId, request.asGame()))

    /** Saves several games of one team at once; one bad row refuses them all. */
    @Transactional
    fun createAll(teamId: UUID, requests: List<TeamEventRequest>): List<AdminGameResponse> {
        val team = team(teamId)
        return requests.map { wrap(team, calendarService.createAsAdmin(teamId, it.asGame())) }
    }

    @Transactional
    fun update(teamId: UUID, eventId: UUID, request: TeamEventRequest): AdminGameResponse =
        wrap(team(teamId), calendarService.updateAsAdmin(teamId, eventId, request.asGame()))

    @Transactional
    fun delete(teamId: UUID, eventId: UUID) = calendarService.deleteAsAdmin(teamId, eventId)

    /**
     * Games of the active season that ended over [RESULT_GRACE] ago, still on, with no score. A game
     * whose time was never known counts from the end of its day.
     */
    @Transactional(readOnly = true)
    fun missingResults(now: Instant = Instant.now()): List<GameResultMissingNotification> {
        val season = seasonRepository.findByIsActiveTrue().orElse(null) ?: return emptyList()
        val teams = teamsOf(season.name).associateBy { it.id!! }
        if (teams.isEmpty()) return emptyList()
        val events = eventRepository.findByTypeAndTeamIdInAndStartsAtGreaterThanEqualAndStartsAtLessThanOrderByStartsAt(
            TeamEventType.GAME,
            teams.keys,
            now.minus(LOOK_BACK),
            now,
        )
        val details = detailsRepository.findByEventIdIn(events.mapNotNull { it.id }).associateBy { it.eventId }
        return events.mapNotNull { event ->
            val d = details[event.id] ?: return@mapNotNull null
            val end = if (event.timeTbd) {
                event.startsAt.atZone(CalendarRules.LISBON).toLocalDate().plusDays(1)
                    .atStartOfDay(CalendarRules.LISBON).toInstant()
            } else {
                event.endsAt
            }
            val missing = d.status == GameStatus.SCHEDULED && d.goalsFor == null && end.plus(RESULT_GRACE) <= now
            if (!missing) return@mapNotNull null
            val team = teams.getValue(event.teamId)
            GameResultMissingNotification(
                eventId = event.id.toString(),
                teamId = team.id.toString(),
                teamName = team.name,
                sport = team.activity.sport,
                opponent = d.opponent,
                startsAt = event.startsAt.toString(),
            )
        }
    }

    /** What deleting this game of [teamId] would also delete. */
    @Transactional(readOnly = true)
    fun atStake(teamId: UUID, eventId: UUID): GameAtStakeResponse {
        if (eventRepository.findById(eventId).orElse(null)?.teamId != teamId) {
            throw NotFoundException(Messages.EVENT_NOT_FOUND)
        }
        return atStake(eventId)
    }

    /** What deleting this event would also delete. */
    @Transactional(readOnly = true)
    fun atStake(eventId: UUID): GameAtStakeResponse = GameAtStakeResponse(
        calledUp = callUpRepository.findByEventId(eventId)?.players?.size ?: 0,
        liveEvents = gameEventRepository.countByEventId(eventId),
        efforts = effortRepository.countByIdEventId(eventId),
        media = mediaRepository.countByEventId(eventId),
    )

    private fun responses(events: List<TeamEvent>, teams: Map<UUID, Team>): List<AdminGameResponse> {
        val games = gameDetailsService.responses(events.mapNotNull { it.id })
        val editors = calendarService.editorNames(events)
        return events.mapNotNull { event ->
            teams[event.teamId]?.let { wrap(it, event.toResponse(null, games[event.id], editors)) }
        }
    }

    private fun wrap(team: Team, event: TeamEventResponse) =
        AdminGameResponse(team.id!!, team.name, team.activity.sport, team.activity.level, event)

    private fun teamsOf(season: String): List<Team> =
        GAME_SPORTS.flatMap { teamRepository.findBySeasonAndSport(season, it) }
            .sortedWith(compareBy({ it.activity.sport }, { it.activity.level }, { it.name }))

    private fun team(teamId: UUID): Team {
        val team = teamRepository.findByIdWithDetails(teamId)
            ?: throw NotFoundException(Messages.TEAM_NOT_FOUND.format(teamId))
        if (team.activity.sport !in GAME_SPORTS) {
            throw BadRequestException(Messages.FEATURE_NOT_FOR_TEAM.format(team.activity.sport, team.activity.level))
        }
        return team
    }

    private fun TeamEventRequest.asGame() = copy(type = TeamEventType.GAME)

    private fun startOf(day: LocalDate): Instant = day.atStartOfDay(CalendarRules.LISBON).toInstant()

    companion object {
        /** The sports whose games the agenda shows. */
        val GAME_SPORTS = listOf(SportRules.FUTSAL, SportRules.VOLEIBOL)
        private const val MAX_DAYS = 400L
        private val RESULT_GRACE: Duration = Duration.ofHours(3)
        private val LOOK_BACK: Duration = Duration.ofDays(120)
    }
}
