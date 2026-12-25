package pt.adcca.controller.dto

import jakarta.validation.Valid
import jakarta.validation.constraints.Max
import jakarta.validation.constraints.Min
import jakarta.validation.constraints.Size
import java.util.UUID

private const val WORST = 1L
private const val BEST = 5L
private const val MAX_COMMENT = 500

data class PlayerEvaluationDto(
    val commitment: Int? = null,
    val respect: Int? = null,
    val teamwork: Int? = null,
    val autonomy: Int? = null,
    val performance: Int? = null,
    val comment: String? = null,
)

/** A player of the squad, with the trainings they came to and both evaluations of the season. */
data class EvaluatedPlayerResponse(
    val athleteId: UUID,
    val name: String,
    val jerseyNumber: Int?,
    val attendancePercent: Int?,
    /** By round, 1 and 2; a round nobody filled in is absent. */
    val rounds: Map<Int, PlayerEvaluationDto>,
)

data class TeamEvaluationsResponse(
    val teamId: UUID,
    val teamName: String,
    val season: String,
    /** Whether the performance is rated too: from Sub-15 up. */
    val withPerformance: Boolean,
    val players: List<EvaluatedPlayerResponse>,
)

data class PlayerEvaluationRequest(
    val athleteId: UUID,
    @field:Min(WORST) @field:Max(BEST)
    val commitment: Int? = null,
    @field:Min(WORST) @field:Max(BEST)
    val respect: Int? = null,
    @field:Min(WORST) @field:Max(BEST)
    val teamwork: Int? = null,
    @field:Min(WORST) @field:Max(BEST)
    val autonomy: Int? = null,
    @field:Min(WORST) @field:Max(BEST)
    val performance: Int? = null,
    @field:Size(max = MAX_COMMENT)
    val comment: String? = null,
)

/** The players that changed; the others stay as they are. A player with nothing filled in is cleared. */
data class SaveEvaluationsRequest(val players: List<@Valid PlayerEvaluationRequest>)
