package pt.adcca.controller.dto

import jakarta.validation.constraints.Min
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Size
import java.util.UUID
import pt.adcca.error.Messages
import pt.adcca.model.enums.CompetitionKind

/** A league's table, worked out from its official games that have a result. */
data class CompetitionTableResponse(
    val played: Int,
    val wins: Int,
    val draws: Int,
    val losses: Int,
    val goalsFor: Int,
    val goalsAgainst: Int,
)

data class TeamCompetitionResponse(
    val id: UUID,
    val name: String,
    val phase: String?,
    val kind: CompetitionKind,
    val resultsUrl: String?,
    val position: Int?,
    /** How many of the team's games belong to it. */
    val games: Int,
    /** Only for a league. */
    val table: CompetitionTableResponse?,
)

data class CompetitionRequest(
    @field:NotBlank
    @field:Size(max = 255)
    val name: String,
    @field:Size(max = 60)
    val phase: String? = null,
    /** Left out, a league. */
    val kind: CompetitionKind? = null,
    /** An https link to the federation's results page; left out when there is none. */
    @field:Size(max = 500)
    val resultsUrl: String? = null,
    @field:Min(1, message = Messages.COMPETITION_POSITION)
    val position: Int? = null,
)
