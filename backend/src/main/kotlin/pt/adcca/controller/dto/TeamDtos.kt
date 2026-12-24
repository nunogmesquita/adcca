package pt.adcca.controller.dto

import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.NotEmpty
import jakarta.validation.constraints.NotNull
import jakarta.validation.constraints.Size
import java.util.UUID
import pt.adcca.model.enums.Nivel
import pt.adcca.model.enums.PlayerPosition
import pt.adcca.model.ScheduleSlot
import pt.adcca.model.Team
import pt.adcca.model.TeamAthlete
import pt.adcca.service.AgeRules
import pt.adcca.service.TeamFeatures

// --- Responses ---

data class TeamScheduleSlotResponse(
    val weekday: String,
    val startTime: String,
    val endTime: String,
)

data class TeamResponse(
    val id: UUID,
    val name: String,
    val activityId: UUID,
    val sport: String,
    val level: String,
    val coaches: List<TeamCoachResponse>,
    val athletes: List<TeamAthleteResponse>,
    /** Team-specific schedule, or activity schedule as fallback */
    val schedule: List<TeamScheduleSlotResponse>,
    val nivel: Nivel? = null,
    /** What the team's escalão records; null for other sports. */
    val ageRules: AgeRules? = null,
    /** What the coach portal shows and records for this team. */
    val features: TeamFeatures = TeamFeatures.of(sport, level),
    val tactics: List<String> = emptyList(),
    /** The team's own WhatsApp group; null when it follows the activity's. */
    val whatsappGroupLink: String? = null,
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
    val position: PlayerPosition? = null,
    val suspended: Boolean = false,
    /** Archived athletes only stay on past seasons' teams (archiving leaves the current ones). */
    val archived: Boolean = false,
)

// --- Requests ---

const val MAX_JERSEY_NUMBER = 99L

data class CreateTeamRequest(
    @field:NotNull
    var activityId: UUID,

    @field:NotBlank
    val name: String,

    val coachIds: List<UUID>? = null,

    /** Optional schedule slots assigned to this team (subset of activity's schedule) */
    val schedule: List<ScheduleSlotRequest>? = null,

    /** The team's own WhatsApp group; blank or null follows the activity's. */
    @field:Size(max = 500)
    val whatsappGroupLink: String? = null,
)

data class UpdateTeamRequest(
    @field:NotBlank
    val name: String,

    val coachIds: List<UUID>? = null,

    /** Optional schedule slots — null means inherit from activity */
    val schedule: List<ScheduleSlotRequest>? = null,

    /** The team's own WhatsApp group; blank or null follows the activity's. */
    @field:Size(max = 500)
    val whatsappGroupLink: String? = null,
)

/** Moves [athleteId] from [fromTeamId] to the team in the path, in one transaction. */
data class MoveAthleteRequest(
    val athleteId: UUID,
    val fromTeamId: UUID,
)

data class AddAthletesRequest(
    @field:NotEmpty
    val athleteIds: List<UUID>,

    /** Map of athleteId → jerseyNumber (optional) */
    val jerseyNumbers: Map<UUID, Int?>? = null,
)

data class UpdateTeamRosterEntryRequest(
    @field:jakarta.validation.constraints.Min(0)
    @field:jakarta.validation.constraints.Max(MAX_JERSEY_NUMBER)
    val jerseyNumber: Int? = null,
    val position: PlayerPosition? = null,
)

data class AssignCoachesRequest(
    val coachIds: List<UUID> = emptyList(),
)

data class AvailableAthleteResponse(
    val id: UUID,
    val name: String,
    val birthDate: String,
    val gender: String,
)

// --- Mapping extensions ---

fun Team.toResponse(isSuspended: ((TeamAthlete) -> Boolean)? = null): TeamResponse {
    // Use team-specific schedule if set, otherwise fall back to activity's schedule
    val effectiveSchedule = this.schedule ?: this.activity.schedule

    return TeamResponse(
        id = this.id!!,
        name = this.name,
        activityId = this.activity.id!!,
        sport = this.activity.sport,
        level = this.activity.level,
        coaches = this.coaches.map { TeamCoachResponse(id = it.id!!, name = it.name) },
        athletes = this.teamAthletes.map { it.toResponse(suspended = isSuspended?.invoke(it) ?: false) },
        schedule = effectiveSchedule
            .sortedWith(compareBy({ it.weekday.ordinal }, { it.startTime }))
            .map { it.toScheduleResponse() },
        nivel = AgeRules.nivelOf(this),
        ageRules = AgeRules.of(this),
        features = TeamFeatures.of(this),
        tactics = this.tactics,
        whatsappGroupLink = this.whatsappGroupLink,
    )
}

fun ScheduleSlot.toScheduleResponse(): TeamScheduleSlotResponse {
    return TeamScheduleSlotResponse(
        weekday = this.weekday.name,
        startTime = this.startTime,
        endTime = this.endTime,
    )
}

fun TeamAthlete.toResponse(suspended: Boolean = false): TeamAthleteResponse {
    return TeamAthleteResponse(
        id = this.athlete.id!!,
        name = this.athlete.name,
        birthDate = this.athlete.birthDate.toString(),
        gender = this.athlete.gender.name,
        jerseyNumber = this.jerseyNumber,
        position = this.position,
        suspended = suspended,
        archived = this.athlete.deletedAt != null,
    )
}
