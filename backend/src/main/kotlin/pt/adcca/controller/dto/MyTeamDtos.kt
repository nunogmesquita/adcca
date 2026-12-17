package pt.adcca.controller.dto

import java.util.UUID
import pt.adcca.model.Team
import pt.adcca.model.TeamCompetition

// --- Responses ---

data class MyTeamResponse(
    val id: UUID,
    val name: String,
    val sport: String,
    val level: String,
    val athleteCount: Int,
    /** The athletes the count is made of, so a coach's total counts someone on two teams once. */
    val athleteIds: List<UUID> = emptyList(),
    val schedule: List<TeamScheduleSlotResponse>,
    val competitionSummary: CompetitionSummaryResponse? = null,
)

/** What the coach may do on a team: change it, or only read it. */
data class MyTeamAccessResponse(val editable: Boolean)

/** The team's league as it stands: its latest phase, and the place in its table. */
data class CompetitionSummaryResponse(
    val competitionName: String,
    val phase: String?,
    val position: Int?,
)

// --- Mapping extensions ---

fun Team.toMyTeamResponse(
    competition: TeamCompetition? = null,
    athleteIds: List<UUID> = this.teamAthletes.mapNotNull { it.athlete.id },
    athleteCount: Int = athleteIds.size,
): MyTeamResponse {
    val effectiveSchedule = this.schedule ?: this.activity.schedule

    return MyTeamResponse(
        id = this.id!!,
        name = this.name,
        sport = this.activity.sport,
        level = this.activity.level,
        athleteCount = athleteCount,
        athleteIds = athleteIds,
        schedule = effectiveSchedule
            .sortedWith(compareBy({ it.weekday.ordinal }, { it.startTime }))
            .map { it.toScheduleResponse() },
        competitionSummary = competition?.let {
            CompetitionSummaryResponse(
                competitionName = it.competitionName,
                phase = it.phase,
                position = it.position,
            )
        },
    )
}
