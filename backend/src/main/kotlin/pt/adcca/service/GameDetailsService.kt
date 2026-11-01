package pt.adcca.service

import java.util.UUID
import org.springframework.stereotype.Service
import pt.adcca.controller.dto.GameDetailsRequest
import pt.adcca.controller.dto.GameDetailsResponse
import pt.adcca.controller.dto.GameResultDto
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.model.GameDetails
import pt.adcca.model.enums.HomeAway
import pt.adcca.repository.GameDetailsRepository

/** The fixture details of games: opponent, competition, half length, mode and result. */
@Service
class GameDetailsService(private val repository: GameDetailsRepository) {

    /** Writes the details of a game event, creating or updating them. */
    fun upsert(eventId: UUID, request: GameDetailsRequest?): GameDetails {
        val opponent = request?.opponent?.trim().orEmpty()
        if (request == null || opponent.isEmpty()) throw BadRequestException(Messages.GAME_OPPONENT_REQUIRED)
        val half = request.halfMinutes ?: DEFAULT_HALF
        if (half !in HALF_MINUTES) throw BadRequestException(Messages.GAME_HALF_MINUTES)
        val result = request.result
        if (result != null && negative(result)) throw BadRequestException(Messages.GAME_RESULT_INVALID)

        val details = repository.findByEventId(eventId)
            ?: GameDetails(eventId, request.homeAway ?: HomeAway.HOME, opponent)
        details.homeAway = request.homeAway ?: details.homeAway
        details.opponent = opponent
        details.competition = request.competition.clean()
        details.official = request.official ?: details.official
        details.serie = request.serie.clean()
        details.round = request.round.clean()
        details.venue = request.venue.clean()
        details.halfMinutes = half
        details.analysisMode = request.analysisMode ?: details.analysisMode
        details.recordPlayers = request.recordPlayers ?: details.recordPlayers
        details.goalsFor = result?.goalsFor
        details.goalsAgainst = result?.goalsAgainst
        details.extraTimeFor = result?.extraTimeFor
        details.extraTimeAgainst = result?.extraTimeAgainst
        details.penaltiesFor = result?.penaltiesFor
        details.penaltiesAgainst = result?.penaltiesAgainst
        return repository.save(details)
    }

    /** A game that stops being a game loses its details. */
    fun remove(eventId: UUID) {
        repository.findByEventId(eventId)?.let { repository.delete(it) }
    }

    fun responses(eventIds: Collection<UUID>): Map<UUID, GameDetailsResponse> =
        repository.findByEventIdIn(eventIds).associate { it.eventId to it.toResponse() }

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

        fun GameDetails.toResponse() = GameDetailsResponse(
            homeAway = homeAway,
            opponent = opponent,
            competition = competition,
            official = official,
            serie = serie,
            round = round,
            venue = venue,
            halfMinutes = halfMinutes,
            analysisMode = analysisMode,
            recordPlayers = recordPlayers,
            result = GameResultDto(
                goalsFor,
                goalsAgainst,
                extraTimeFor,
                extraTimeAgainst,
                penaltiesFor,
                penaltiesAgainst,
            ),
            externalSource = externalSource,
            externalId = externalId,
            travel = travel,
            trainsOnDay = trainsOnDay,
            meal = meal,
            plannedTactic = plannedTactic,
        )
    }
}
