package pt.adcca.controller

import jakarta.validation.Valid
import org.springframework.http.HttpStatus
import org.springframework.web.bind.annotation.DeleteMapping
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.AddAthletesRequest
import pt.adcca.controller.dto.AssignCoachesRequest
import pt.adcca.controller.dto.AvailableAthleteResponse
import pt.adcca.controller.dto.CreateTeamRequest
import pt.adcca.controller.dto.TeamResponse
import pt.adcca.controller.dto.UpdateJerseyNumberRequest
import pt.adcca.controller.dto.UpdateTeamRequest
import pt.adcca.controller.dto.toResponse
import pt.adcca.service.TeamService
import java.util.UUID

@RestController
@RequestMapping("/api/v1/admin/teams")
class TeamController(
    private val teamService: TeamService,
) {

    @GetMapping
    fun getTeams(
        @RequestParam sport: String,
        @RequestParam(required = false) season: String?,
        @RequestParam(required = false) level: String?,
    ): List<TeamResponse> {
        return teamService.getTeamsBySeasonAndSport(
            season = season,
            sport = sport,
            level = level,
        ).map { it.toResponse() }
    }

    @GetMapping("/by-activity/{activityId}")
    fun getTeamsByActivity(@PathVariable activityId: UUID): List<TeamResponse> {
        return teamService.getTeamsByActivity(activityId).map { it.toResponse() }
    }

    @GetMapping("/available-athletes")
    fun getAvailableAthletes(
        @RequestParam sport: String,
        @RequestParam(required = false) season: String?,
        @RequestParam(required = false) level: String?,
    ): List<AvailableAthleteResponse> {
        return teamService.getAvailableAthletes(season = season, sport = sport, level = level)
    }

    @GetMapping("/{id}")
    fun getTeamById(@PathVariable id: UUID): TeamResponse {
        return teamService.getTeamById(id).toResponse()
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    fun createTeam(@Valid @RequestBody request: CreateTeamRequest): TeamResponse {
        val team = teamService.createTeam(
            activityId = request.activityId,
            name = request.name,
            coachIds = request.coachIds,
            schedule = request.schedule,
        )
        return teamService.getTeamById(team.id!!).toResponse()
    }

    @PutMapping("/{id}")
    fun updateTeam(
        @PathVariable id: UUID,
        @Valid @RequestBody request: UpdateTeamRequest,
    ): TeamResponse {
        teamService.updateTeam(
            id = id,
            name = request.name,
            coachIds = request.coachIds,
            schedule = request.schedule,
        )
        return teamService.getTeamById(id).toResponse()
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun deleteTeam(@PathVariable id: UUID) {
        teamService.deleteTeam(id)
    }

    @PostMapping("/{id}/athletes")
    fun addAthletes(
        @PathVariable id: UUID,
        @Valid @RequestBody request: AddAthletesRequest,
    ): TeamResponse {
        teamService.addAthletes(
            teamId = id,
            athleteIds = request.athleteIds,
            jerseyNumbers = request.jerseyNumbers,
        )
        return teamService.getTeamById(id).toResponse()
    }

    @DeleteMapping("/{id}/athletes/{athleteId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun removeAthlete(
        @PathVariable id: UUID,
        @PathVariable athleteId: UUID,
    ) {
        teamService.removeAthlete(teamId = id, athleteId = athleteId)
    }

    @PutMapping("/{id}/athletes/{athleteId}/jersey")
    fun updateJerseyNumber(
        @PathVariable id: UUID,
        @PathVariable athleteId: UUID,
        @Valid @RequestBody request: UpdateJerseyNumberRequest,
    ): TeamResponse {
        teamService.updateAthleteJerseyNumber(
            teamId = id,
            athleteId = athleteId,
            jerseyNumber = request.jerseyNumber,
        )
        return teamService.getTeamById(id).toResponse()
    }

    @PutMapping("/{id}/coaches")
    fun assignCoaches(
        @PathVariable id: UUID,
        @Valid @RequestBody request: AssignCoachesRequest,
    ): TeamResponse {
        teamService.assignCoaches(teamId = id, coachIds = request.coachIds)
        return teamService.getTeamById(id).toResponse()
    }
}
