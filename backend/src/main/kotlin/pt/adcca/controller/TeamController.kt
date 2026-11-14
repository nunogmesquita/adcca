package pt.adcca.controller

import jakarta.validation.Valid
import java.util.UUID
import org.springframework.http.HttpStatus
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.transaction.annotation.Transactional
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
import pt.adcca.controller.dto.MoveAthleteRequest
import pt.adcca.controller.dto.TeamResponse
import pt.adcca.controller.dto.UpdateTeamRosterEntryRequest
import pt.adcca.controller.dto.UpdateTeamRequest
import pt.adcca.controller.dto.toResponse
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.model.TeamAthlete
import pt.adcca.service.CoachScopeService
import pt.adcca.service.FeeSuspensionService
import pt.adcca.service.TeamService

@RestController
@RequestMapping("/api/v1/admin/teams")
@Transactional(readOnly = true)
class TeamController(
    private val coachScopeService: CoachScopeService,
    private val teamService: TeamService,
    private val feeSuspensionService: FeeSuspensionService,
) {

    private fun suspensionChecker(): (TeamAthlete) -> Boolean {
        val suspensions = feeSuspensionService.activeOn()
        return { suspensions.coversAthlete(it.athlete.id!!, it.athlete.parent.id!!) }
    }

    @GetMapping
    fun getTeams(
        @RequestParam sport: String,
        @RequestParam(required = false) season: String?,
        @RequestParam(required = false) level: String?,
    ): List<TeamResponse> {
        val checker = suspensionChecker()
        val scope = coachScopeService.currentScope()
        return teamService.getTeamsBySeasonAndSport(
            season = season,
            sport = sport,
            level = level,
        ).filter { scope == null || it.id!! in scope.teamIds }
            .map { it.toResponse(checker) }
            .map { if (scope == null) it else it.forCoach() }
    }

    @GetMapping("/by-activity/{activityId}")
    fun getTeamsByActivity(@PathVariable activityId: UUID): List<TeamResponse> {
        val checker = suspensionChecker()
        return teamService.getTeamsByActivity(activityId).map { it.toResponse(checker) }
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
        val scope = coachScopeService.currentScope()
        scope?.requireTeam(id)
        val response = teamService.getTeamById(id).toResponse(suspensionChecker())
        return if (scope == null) response else response.forCoach()
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    @PreAuthorize("hasRole('ADMIN')")
    fun createTeam(@Valid @RequestBody request: CreateTeamRequest): TeamResponse {
        val team = teamService.createTeam(
            activityId = request.activityId,
            name = request.name,
            coachIds = request.coachIds,
            schedule = request.schedule,
        )
        return teamService.getTeamById(team.id!!).toResponse(suspensionChecker())
    }

    @PutMapping("/{id}")
    @Transactional
    @PreAuthorize("hasRole('ADMIN')")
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
        return teamService.getTeamById(id).toResponse(suspensionChecker())
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    @PreAuthorize("hasRole('ADMIN')")
    fun deleteTeam(@PathVariable id: UUID) {
        teamService.deleteTeam(id)
    }

    @PostMapping("/{id}/athletes")
    @Transactional
    @PreAuthorize("hasRole('ADMIN')")
    fun addAthletes(
        @PathVariable id: UUID,
        @Valid @RequestBody request: AddAthletesRequest,
    ): TeamResponse {
        teamService.addAthletes(
            teamId = id,
            athleteIds = request.athleteIds,
            jerseyNumbers = request.jerseyNumbers,
        )
        return teamService.getTeamById(id).toResponse(suspensionChecker())
    }

    @PostMapping("/{id}/athletes/move")
    @Transactional
    @PreAuthorize("hasRole('ADMIN')")
    fun moveAthlete(
        @PathVariable id: UUID,
        @Valid @RequestBody request: MoveAthleteRequest,
    ): TeamResponse {
        teamService.moveAthlete(fromTeamId = request.fromTeamId, toTeamId = id, athleteId = request.athleteId)
        return teamService.getTeamById(id).toResponse(suspensionChecker())
    }

    @DeleteMapping("/{id}/athletes/{athleteId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    @PreAuthorize("hasRole('ADMIN')")
    fun removeAthlete(
        @PathVariable id: UUID,
        @PathVariable athleteId: UUID,
    ) {
        teamService.removeAthlete(teamId = id, athleteId = athleteId)
    }

    @PutMapping("/{id}/athletes/{athleteId}")
    @Transactional
    @PreAuthorize("hasRole('ADMIN')")
    fun updateRosterEntry(
        @PathVariable id: UUID,
        @PathVariable athleteId: UUID,
        @Valid @RequestBody request: UpdateTeamRosterEntryRequest,
    ): TeamResponse {
        if (request.position != null) throw BadRequestException(Messages.ROSTER_POSITION_COACH_ONLY)
        teamService.updateRosterEntry(id, athleteId, request.jerseyNumber, null, editPosition = false)
        return teamService.getTeamById(id).toResponse(suspensionChecker())
    }

    @PutMapping("/{id}/coaches")
    @Transactional
    @PreAuthorize("hasRole('ADMIN')")
    fun assignCoaches(
        @PathVariable id: UUID,
        @Valid @RequestBody request: AssignCoachesRequest,
    ): TeamResponse {
        teamService.assignCoaches(teamId = id, coachIds = request.coachIds)
        return teamService.getTeamById(id).toResponse(suspensionChecker())
    }
}
