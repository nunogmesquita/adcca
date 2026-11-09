package pt.adcca.controller.dto

import jakarta.validation.constraints.Size
import pt.adcca.model.SetScore
import pt.adcca.model.enums.AnalysisMode
import pt.adcca.model.enums.HomeAway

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
    @field:Size(max = 120)
    val opponent: String? = null,
    @field:Size(max = 120)
    val competition: String? = null,
    val official: Boolean? = null,
    @field:Size(max = 30)
    val serie: String? = null,
    @field:Size(max = 30)
    val round: String? = null,
    @field:Size(max = 160)
    val venue: String? = null,
    val halfMinutes: Int? = null,
    val analysisMode: AnalysisMode? = null,
    val recordPlayers: Boolean? = null,
    val result: GameResultDto? = null,
)

data class GameDetailsResponse(
    val homeAway: HomeAway,
    val opponent: String,
    val competition: String?,
    val official: Boolean,
    val serie: String?,
    val round: String?,
    val venue: String?,
    val halfMinutes: Int,
    val analysisMode: AnalysisMode,
    val recordPlayers: Boolean,
    val result: GameResultDto,
    val externalSource: String?,
    val externalId: String?,
    val travel: String? = null,
    val trainsOnDay: Boolean? = null,
    val meal: String? = null,
    val plannedTactic: String? = null,
)
