package pt.adcca.controller.dto

import jakarta.validation.constraints.NotBlank
import java.time.Instant
import java.util.UUID
import pt.adcca.model.TeamCompetition

// --- Responses ---

data class TeamCompetitionResponse(
    val id: UUID,
    val teamId: UUID,
    val season: String,
    val competitionName: String,
    val serie: Int?,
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
    val competitionName: String,
    val serie: Int? = null,
    val position: Int? = null,
    val points: Int = 0,
    val gamesPlayed: Int = 0,
    val wins: Int = 0,
    val draws: Int = 0,
    val losses: Int = 0,
    val goalsFor: Int = 0,
    val goalsAgainst: Int = 0,
    val nextOpponents: List<String> = emptyList(),
)

// --- Mapping extensions ---

fun TeamCompetition.toResponse(): TeamCompetitionResponse {
    return TeamCompetitionResponse(
        id = this.id!!,
        teamId = this.team.id!!,
        season = this.season,
        competitionName = this.competitionName,
        serie = this.serie,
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
