package pt.adcca.controller.dto

import jakarta.validation.constraints.Size
import java.util.UUID
import pt.adcca.model.SetScore
import pt.adcca.model.enums.GameStatus
import pt.adcca.model.enums.HomeAway
import pt.adcca.model.enums.LiveState
import pt.adcca.model.enums.ResultSource

/** The result of a game, as far as it is known; extra time and penalties are entered after the game. */
data class GameResultDto(
    val goalsFor: Int? = null,
    val goalsAgainst: Int? = null,
    val extraTimeFor: Int? = null,
    val extraTimeAgainst: Int? = null,
    val penaltiesFor: Int? = null,
    val penaltiesAgainst: Int? = null,
    /** A volleyball result, set by set; the goals then are the sets won, worked out on save. */
    val sets: List<SetScore>? = null,
)

data class GameDetailsRequest(
    val homeAway: HomeAway? = null,
    /** The club played; its name is copied onto the game. */
    val opponentClubId: UUID? = null,
    /** One of the team's competitions; its name and phase are copied onto the game. */
    val competitionId: UUID? = null,
    /** A one-off competition typed for this game, when [competitionId] is left out. */
    @field:Size(max = 120)
    val competition: String? = null,
    val official: Boolean? = null,
    @field:Size(max = 60)
    val serie: String? = null,
    @field:Size(max = 30)
    val round: String? = null,
    @field:Size(max = 160)
    val venue: String? = null,
    @field:Size(max = 500)
    val venueMapsUrl: String? = null,
    val status: GameStatus? = null,
    val halfMinutes: Int? = null,
    val recordPlayers: Boolean? = null,
    val result: GameResultDto? = null,
)

data class GameDetailsResponse(
    val homeAway: HomeAway,
    val opponent: String,
    val opponentClubId: UUID?,
    val opponentInitials: String,
    val opponentCrestUrl: String?,
    val status: GameStatus,
    val competition: String?,
    val competitionId: UUID?,
    val official: Boolean,
    val serie: String?,
    val round: String?,
    val venue: String?,
    /** The saved Maps link of the venue, if any. */
    val venueMapsUrl: String?,
    /** What "ver no mapa" opens: [venueMapsUrl], else a search for the venue. */
    val mapsLink: String?,
    val halfMinutes: Int,
    val recordPlayers: Boolean,
    val result: GameResultDto,
    val externalSource: String?,
    val externalId: String?,
    /** Where the result came from; null while there is none. */
    val resultSource: ResultSource? = null,
    /** How far the live record has got. */
    val liveState: LiveState = LiveState.NONE,
)
