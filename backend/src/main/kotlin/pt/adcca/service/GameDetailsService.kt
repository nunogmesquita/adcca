package pt.adcca.service

import java.util.UUID
import org.springframework.stereotype.Service
import pt.adcca.controller.dto.GameDetailsRequest
import pt.adcca.controller.dto.GameDetailsResponse
import pt.adcca.controller.dto.GameResultDto
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.GameDetails
import pt.adcca.model.OpponentClub
import pt.adcca.model.SetScore
import pt.adcca.model.enums.HomeAway
import pt.adcca.model.enums.ResultSource
import pt.adcca.repository.GameDetailsRepository
import pt.adcca.repository.TeamCompetitionRepository

/** The fixture details of games: opponent, competition, half length, mode and result. */
@Service
class GameDetailsService(
    private val repository: GameDetailsRepository,
    private val clubService: OpponentClubService,
    private val competitionRepository: TeamCompetitionRepository,
) {

    /**
     * Writes the details of a game event, creating or updating them. A team with [setScores]
     * (volleyball) types the result set by set and the sets won are worked out here. Home games are
     * always at the club's pavilion; an away game without a venue takes the opponent's usual one.
     * A postponed game whose date moved ([dateMoved]) is scheduled again.
     */
    fun upsert(
        teamId: UUID,
        eventId: UUID,
        request: GameDetailsRequest?,
        setScores: Boolean = false,
        dateMoved: Boolean = false,
    ): GameDetails {
        if (request == null) throw BadRequestException(Messages.GAME_CLUB_REQUIRED)
        val club = clubService.require(request.opponentClubId)
        val half = request.halfMinutes ?: DEFAULT_HALF
        if (half !in HALF_MINUTES) throw BadRequestException(Messages.GAME_HALF_MINUTES)
        val result = request.result
        if (result != null && negative(result)) throw BadRequestException(Messages.GAME_RESULT_INVALID)
        val sets = validSets(result, setScores)

        val existing = repository.findByEventId(eventId)
        val details = existing ?: GameDetails(eventId, request.homeAway ?: HomeAway.HOME, club.name, club.id)
        details.homeAway = request.homeAway ?: details.homeAway
        details.opponent = club.name
        details.opponentClubId = club.id
        details.status = GameRules.statusAfter(request.status, existing?.status, dateMoved)
        details.official = request.official ?: details.official
        details.applyCompetition(teamId, request)
        details.round = request.round.clean()
        if (!details.official) {
            // A friendly belongs to no competition.
            details.competition = null
            details.competitionId = null
            details.serie = null
            details.round = null
        }
        details.applyVenue(request, club)
        details.halfMinutes = half
        details.recordPlayers = request.recordPlayers ?: details.recordPlayers
        if (setScores) details.applySets(sets) else details.applyGoals(result)
        return repository.save(details)
    }

    /** One of the team's competitions, its name and phase copied; or a one-off typed for this game. */
    private fun GameDetails.applyCompetition(teamId: UUID, request: GameDetailsRequest) {
        val entry = request.competitionId?.let { id ->
            competitionRepository.findById(id).orElse(null)?.takeIf { it.team.id == teamId }
                ?: throw NotFoundException(Messages.COMPETITION_NOT_FOUND)
        }
        competitionId = entry?.id
        competition = entry?.competitionName ?: request.competition.clean()
        serie = if (entry != null) entry.phase else request.serie.clean()
    }

    /** Home is the club's pavilion; away is what was typed, else the opponent's usual pavilion. */
    private fun GameDetails.applyVenue(request: GameDetailsRequest, club: OpponentClub) {
        val awayVenue = request.venue.clean() ?: club.pavilionName
        val awayMaps = OpponentClubService.mapsUrl(request.venueMapsUrl)
            ?: club.pavilionMapsUrl.takeIf { awayVenue != null && awayVenue == club.pavilionName }
        val (place, maps) = GameRules.venueOf(homeAway, awayVenue, awayMaps)
        venue = place
        venueMapsUrl = maps
    }

    /** The sets of a volleyball result, or null; sets are refused for teams that count goals. */
    private fun validSets(result: GameResultDto?, setScores: Boolean): List<SetScore>? {
        val sets = result?.sets?.takeIf { it.isNotEmpty() } ?: return null
        if (!setScores) throw BadRequestException(Messages.GAME_SETS_NOT_USED)
        if (!SetResult.isValid(sets)) throw BadRequestException(Messages.GAME_SETS_INVALID)
        return sets
    }

    private fun GameDetails.applySets(sets: List<SetScore>?) {
        resultSource = if (sets.isNullOrEmpty()) null else ResultSource.TYPED
        setScores = sets
        goalsFor = sets?.let { SetResult.won(it) }
        goalsAgainst = sets?.let { SetResult.lost(it) }
        extraTimeFor = null
        extraTimeAgainst = null
        penaltiesFor = null
        penaltiesAgainst = null
    }

    private fun GameDetails.applyGoals(result: GameResultDto?) {
        // Saving the game with the score it already has (the live one, say) leaves its source alone;
        // a score typed over it, or cleared, is the coach's.
        if (result?.goalsFor != goalsFor || result?.goalsAgainst != goalsAgainst) {
            resultSource = if (result?.goalsFor == null) null else ResultSource.TYPED
        }
        goalsFor = result?.goalsFor
        goalsAgainst = result?.goalsAgainst
        extraTimeFor = result?.extraTimeFor
        extraTimeAgainst = result?.extraTimeAgainst
        penaltiesFor = result?.penaltiesFor
        penaltiesAgainst = result?.penaltiesAgainst
    }

    /** A game that stops being a game loses its details. */
    fun remove(eventId: UUID) {
        repository.findByEventId(eventId)?.let { repository.delete(it) }
    }

    fun responses(eventIds: Collection<UUID>): Map<UUID, GameDetailsResponse> {
        val games = repository.findByEventIdIn(eventIds)
        val crests = crestsOf(games)
        return games.associate { it.eventId to it.toResponse(crests[it.opponentClubId]) }
    }

    /** The response of one saved game, with its opponent's crest. */
    fun response(details: GameDetails): GameDetailsResponse =
        details.toResponse(crestsOf(listOf(details))[details.opponentClubId])

    /** Crest links by club id for these games' opponents. */
    fun crestsOf(games: Collection<GameDetails>): Map<UUID, String> =
        clubService.crestUrls(clubService.findAll(games.mapNotNull { it.opponentClubId }.toSet()))

    private fun negative(r: GameResultDto) =
        listOfNotNull(
            r.goalsFor,
            r.goalsAgainst,
            r.extraTimeFor,
            r.extraTimeAgainst,
            r.penaltiesFor,
            r.penaltiesAgainst,
        )
            .any { it < 0 }

    private fun String?.clean() = this?.trim()?.ifEmpty { null }

    companion object {
        const val DEFAULT_HALF = 25
        val HALF_MINUTES = setOf(20, 25, 30)

        fun GameDetails.toResponse(crestUrl: String? = null) = GameDetailsResponse(
            homeAway = homeAway,
            opponent = opponent,
            opponentClubId = opponentClubId,
            opponentInitials = OpponentClubService.initialsOf(opponent),
            opponentCrestUrl = crestUrl,
            status = status,
            competition = competition,
            competitionId = competitionId,
            official = official,
            serie = serie,
            round = round,
            venue = venue,
            venueMapsUrl = venueMapsUrl,
            mapsLink = GameRules.mapsLink(venue, venueMapsUrl),
            halfMinutes = halfMinutes,
            recordPlayers = recordPlayers,
            result = GameResultDto(
                goalsFor,
                goalsAgainst,
                extraTimeFor,
                extraTimeAgainst,
                penaltiesFor,
                penaltiesAgainst,
                setScores,
            ),
            externalSource = externalSource,
            externalId = externalId,
            resultSource = resultSource,
            liveState = liveState,
        )
    }
}
