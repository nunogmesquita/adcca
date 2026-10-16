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
    val schedule: List<TeamScheduleSlotResponse>,
    val competitionSummary: CompetitionSummaryResponse? = null,
)

data class CompetitionSummaryResponse(
    val competitionName: String,
    val position: Int?,
    val points: Int,
)

// --- Mapping extensions ---

fun Team.toMyTeamResponse(
    competition: TeamCompetition? = null,
    athleteCount: Int = this.teamAthletes.size,
): MyTeamResponse {
    val effectiveSchedule = this.schedule ?: this.activity.schedule

    return MyTeamResponse(
        id = this.id!!,
        name = this.name,
        sport = this.activity.sport,
        level = this.activity.level,
        athleteCount = athleteCount,
        schedule = effectiveSchedule
            .sortedWith(compareBy({ it.weekday.ordinal }, { it.startTime }))
            .map { it.toScheduleResponse() },
        competitionSummary = competition?.let {
            CompetitionSummaryResponse(
                competitionName = it.competitionName,
                position = it.position,
                points = it.points,
            )
        },
    )
}
