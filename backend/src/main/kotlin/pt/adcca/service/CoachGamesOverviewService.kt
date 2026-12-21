package pt.adcca.service

import java.time.Duration
import java.time.Instant
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.LastGameDto
import pt.adcca.controller.dto.NextGameDto
import pt.adcca.controller.dto.TeamGamesOverviewResponse
import pt.adcca.model.GameDetails
import pt.adcca.model.Team
import pt.adcca.model.TeamEvent
import pt.adcca.model.enums.GameStatus
import pt.adcca.model.enums.LiveState
import pt.adcca.model.enums.TeamEventType
import pt.adcca.repository.CallUpRepository
import pt.adcca.repository.GameDetailsRepository
import pt.adcca.repository.GameEffortRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.TeamEventRepository
import pt.adcca.repository.TeamRepository

/**
 * For the coach's Início: each of their teams that plays games, with its last result (or the game
 * being played) and its next game with what is still to prepare.
 */
@Service
class CoachGamesOverviewService(
    private val seasonRepository: SeasonRepository,
    private val teamRepository: TeamRepository,
    private val eventRepository: TeamEventRepository,
    private val gameDetailsRepository: GameDetailsRepository,
    private val callUpRepository: CallUpRepository,
    private val effortRepository: GameEffortRepository,
) {

    @Transactional(readOnly = true)
    fun overview(coachId: UUID, now: Instant = Instant.now()): List<TeamGamesOverviewResponse> {
        val season = seasonRepository.findByIsActiveTrue().orElse(null)?.name ?: return emptyList()
        return teamRepository.findByCoachIdAndSeason(coachId, season)
            .filter { TeamFeatures.of(it).games }
            .sortedBy { it.name }
            .map { team -> overviewOf(team, now) }
    }

    private fun overviewOf(team: Team, now: Instant): TeamGamesOverviewResponse {
        val games = eventRepository.findByTeamIdAndTypeOrderByStartsAt(team.id!!, TeamEventType.GAME)
        val details = gameDetailsRepository.findByEventIdIn(games.mapNotNull { it.id }).associateBy { it.eventId }
        val played = games.filter { game ->
            val d = details[game.id]
            d != null && d.status == GameStatus.SCHEDULED && game.startsAt <= now
        }
        val upcoming = games.filter { game ->
            val d = details[game.id]
            d != null && d.status == GameStatus.SCHEDULED && game.startsAt > now
        }
        val last = played.lastOrNull()?.let { lastOf(it, details.getValue(it.id!!), now) }
        val next = upcoming.firstOrNull()?.let { nextOf(it, details.getValue(it.id!!)) }
        return TeamGamesOverviewResponse(team.id!!, team.name, team.activity.sport, last, next)
    }

    private fun lastOf(game: TeamEvent, d: GameDetails, now: Instant): LastGameDto {
        val called = callUpRepository.findByEventId(game.id!!)?.players.orEmpty().map { it.athleteId }.toSet()
        val rated = effortRepository.findByIdEventId(game.id!!).map { it.id.athleteId }.toSet()
        val live = d.liveState == LiveState.IN_PROGRESS && Duration.between(game.startsAt, now) < LIVE_FOR
        return LastGameDto(
            eventId = game.id!!,
            startsAt = game.startsAt,
            opponent = d.opponent,
            homeAway = d.homeAway,
            competition = d.competition,
            round = d.round,
            goalsFor = d.goalsFor,
            goalsAgainst = d.goalsAgainst,
            setScores = d.setScores,
            resultSource = d.resultSource,
            inProgress = live,
            effortsToFill = (called - rated).size,
        )
    }

    private fun nextOf(game: TeamEvent, d: GameDetails): NextGameDto {
        val callUp = callUpRepository.findByEventId(game.id!!)
        return NextGameDto(
            eventId = game.id!!,
            startsAt = game.startsAt,
            opponent = d.opponent,
            homeAway = d.homeAway,
            competition = d.competition,
            round = d.round,
            venue = d.venue,
            calledUp = callUp?.players?.size ?: 0,
        )
    }

    private companion object {
        /** How long after kickoff a game still being recorded counts as being played. */
        val LIVE_FOR: Duration = Duration.ofMinutes(150)
    }
}
