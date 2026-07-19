package pt.adcca.controller.dto

import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.NotEmpty
import jakarta.validation.constraints.NotNull
import pt.adcca.model.ScheduleSlot
import pt.adcca.model.Team
import pt.adcca.model.TeamAthlete
import java.util.UUID

// --- Responses ---

data class TeamScheduleSlotResponse(
    val weekday: String,
    val weekdayKey: String,
    val startTime: String,
    val endTime: String,
)

data class TeamResponse(
    val id: UUID,
    val name: String,
    val activityId: UUID,
    val sport: String,
    val sportKey: String,
    val level: String,
    val levelGroupKey: String,
    val coach: TeamCoachResponse?,
    val athletes: List<TeamAthleteResponse>,
    /** Team-specific schedule, or activity schedule as fallback */
    val schedule: List<TeamScheduleSlotResponse>,
)

data class TeamCoachResponse(
    val id: UUID,
    val name: String,
)

data class TeamAthleteResponse(
    val id: UUID,
    val name: String,
    val birthDate: String,
    val gender: String,
    val jerseyNumber: Int?,
)

// --- Requests ---

data class CreateTeamRequest(
    @field:NotNull
    val activityId: UUID,

    @field:NotBlank
    val name: String,

    val coachId: UUID? = null,

    /** Optional schedule slots assigned to this team (subset of activity's schedule) */
    val schedule: List<ScheduleSlotRequest>? = null,
)

data class UpdateTeamRequest(
    @field:NotBlank
    val name: String,

    val coachId: UUID? = null,

    /** Optional schedule slots — null means inherit from activity */
    val schedule: List<ScheduleSlotRequest>? = null,
)

data class AddAthletesRequest(
    @field:NotEmpty
    val athleteIds: List<UUID>,

    /** Map of athleteId → jerseyNumber (optional) */
    val jerseyNumbers: Map<UUID, Int?>? = null,
)

data class UpdateJerseyNumberRequest(
    val jerseyNumber: Int? = null,
)

data class AssignCoachRequest(
    val coachId: UUID? = null,
)

// --- Mapping extensions ---

fun Team.toResponse(): TeamResponse {
    // Use team-specific schedule if set, otherwise fall back to activity's schedule
    val effectiveSchedule = this.schedule ?: this.activity.schedule

    return TeamResponse(
        id = this.id!!,
        name = this.name,
        activityId = this.activity.id!!,
        sport = this.activity.sport,
        sportKey = this.activity.sport,
        level = this.activity.level.name,
        levelGroupKey = this.activity.level.groupKey,
        coach = this.coach?.let { TeamCoachResponse(id = it.id!!, name = it.name) },
        athletes = this.teamAthletes.map { it.toResponse() },
        schedule = effectiveSchedule
            .sortedWith(compareBy({ it.weekday.ordinal }, { it.startTime }))
            .map { it.toScheduleResponse() },
    )
}

fun ScheduleSlot.toScheduleResponse(): TeamScheduleSlotResponse {
    return TeamScheduleSlotResponse(
        weekday = this.weekday.displayName,
        weekdayKey = this.weekday.name,
        startTime = this.startTime,
        endTime = this.endTime,
    )
}

fun TeamAthlete.toResponse(): TeamAthleteResponse {
    return TeamAthleteResponse(
        id = this.athlete.id!!,
        name = this.athlete.name,
        birthDate = this.athlete.birthDate.toString(),
        gender = this.athlete.gender.name,
        jerseyNumber = this.jerseyNumber,
    )
}
