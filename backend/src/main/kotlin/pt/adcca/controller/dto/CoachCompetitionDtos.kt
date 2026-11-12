package pt.adcca.controller.dto

import jakarta.validation.constraints.Min
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Size
import java.time.Instant
import java.util.UUID
import pt.adcca.error.Messages
import pt.adcca.model.TeamCompetition

// --- Responses ---

data class TeamCompetitionResponse(
    val id: UUID,
    val teamId: UUID,
    val season: String,
    val competitionName: String,
    val serie: Int?,
    val resultsUrl: String?,
    val position: Int?,
    val points: Int,
    val gamesPlayed: Int,
    val wins: Int,
    val draws: Int,
    val losses: Int,
    val goalsFor: Int,
    val goalsAgainst: Int,
    val nextOpponents: List<String>,
    val createdAt: Instant?,
    val updatedAt: Instant?,
)

// --- Requests ---

data class UpdateCompetitionRequest(
    @field:NotBlank
    @field:Size(max = 255)
    val competitionName: String,
    @field:Min(0, message = Messages.NON_NEGATIVE)
    val serie: Int? = null,
    /** An https link to the federation's results page; left out when there is none. */
    @field:Size(max = 500)
    val resultsUrl: String? = null,
    @field:Min(0, message = Messages.NON_NEGATIVE)
    val position: Int? = null,
    @field:Min(0, message = Messages.NON_NEGATIVE)
    val points: Int = 0,
    @field:Min(0, message = Messages.NON_NEGATIVE)
    val gamesPlayed: Int = 0,
    @field:Min(0, message = Messages.NON_NEGATIVE)
    val wins: Int = 0,
    @field:Min(0, message = Messages.NON_NEGATIVE)
    val draws: Int = 0,
    @field:Min(0, message = Messages.NON_NEGATIVE)
    val losses: Int = 0,
    @field:Min(0, message = Messages.NON_NEGATIVE)
    val goalsFor: Int = 0,
    @field:Min(0, message = Messages.NON_NEGATIVE)
    val goalsAgainst: Int = 0,
    @field:Size(max = MAX_NEXT_OPPONENTS)
    val nextOpponents: List<String> = emptyList(),
) {
    companion object {
        const val MAX_NEXT_OPPONENTS = 10
        const val MAX_OPPONENT_LENGTH = 100
    }
}

/** Who the team plays against and where the results are published; the standings are left as they are. */
data class CompetitionDetailsRequest(
    @field:NotBlank
    @field:Size(max = 255)
    val competitionName: String,
    @field:Min(0, message = Messages.NON_NEGATIVE)
    val serie: Int? = null,
    @field:Size(max = 500)
    val resultsUrl: String? = null,
)

// --- Mapping extensions ---

fun TeamCompetition.toResponse(): TeamCompetitionResponse {
    return TeamCompetitionResponse(
        id = this.id!!,
        teamId = this.team.id!!,
        season = this.season,
        competitionName = this.competitionName,
        serie = this.serie,
        resultsUrl = this.resultsUrl,
        position = this.position,
        points = this.points,
        gamesPlayed = this.gamesPlayed,
        wins = this.wins,
        draws = this.draws,
        losses = this.losses,
        goalsFor = this.goalsFor,
        goalsAgainst = this.goalsAgainst,
        nextOpponents = this.nextOpponents,
        createdAt = this.createdAt,
        updatedAt = this.updatedAt,
    )
}
