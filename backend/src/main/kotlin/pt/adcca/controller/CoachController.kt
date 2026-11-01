package pt.adcca.controller

import jakarta.validation.Valid
import java.util.UUID
import org.springframework.http.HttpStatus
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.security.oauth2.jwt.Jwt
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
import pt.adcca.controller.dto.CoachResponse
import pt.adcca.controller.dto.UpdateRosterEntryRequest
import pt.adcca.controller.dto.CoachTeamResponse
import pt.adcca.controller.dto.CreateCoachRequest
import pt.adcca.controller.dto.MyTeamResponse
import pt.adcca.controller.dto.SquadAthleteResponse
import pt.adcca.controller.dto.TeamCompetitionResponse
import pt.adcca.controller.dto.TeamNivelResponse
import pt.adcca.controller.dto.TeamTacticsResponse
import pt.adcca.controller.dto.UpdateClinicalStatusRequest
import pt.adcca.controller.dto.UpdateCoachRequest
import pt.adcca.controller.dto.UpdateCompetitionRequest
import pt.adcca.controller.dto.UpdateTeamNivelRequest
import pt.adcca.controller.dto.UpdateTeamTacticsRequest
import pt.adcca.service.CoachAccountService
import pt.adcca.service.CoachAuthService
import pt.adcca.service.CoachCompetitionService
import pt.adcca.service.CoachService
import pt.adcca.service.CoachTeamsService
import pt.adcca.service.CoachSquadService
import pt.adcca.service.TeamService

@RestController
@RequestMapping("/api/v1/admin/coaches")
class CoachController(
    private val coachService: CoachService,
    private val coachAuthService: CoachAuthService,
    private val coachAccountService: CoachAccountService,
    private val teamService: TeamService,
    private val coachSquadService: CoachSquadService,
    private val coachCompetitionService: CoachCompetitionService,
    private val coachTeamsService: CoachTeamsService,
) {

    @GetMapping
    fun listCoaches(): List<CoachResponse> {
        return coachService.listCoaches()
    }

    @GetMapping("/{id}")
    fun getCoach(@PathVariable id: UUID): CoachResponse = coachService.getCoachById(id)

    @GetMapping("/{id}/teams")
    @PreAuthorize("hasRole('ADMIN')")
    fun getTeams(
        @PathVariable id: UUID,
        @RequestParam(required = false) season: String?,
    ): List<CoachTeamResponse> = coachTeamsService.teamsOf(id, season)

    @GetMapping("/my-teams")
    @PreAuthorize("hasAnyRole('COACH', 'ADMIN')")
    fun getMyTeams(
        @AuthenticationPrincipal jwt: Jwt?,
        @RequestParam(required = false) season: String?,
    ): List<MyTeamResponse> {
        val coach = coachAuthService.resolveCoach(jwt)
        return teamService.getTeamsByCoach(coach.id!!, season)
    }

    @GetMapping("/my-teams/{teamId}/squad")
    @PreAuthorize("hasAnyRole('COACH', 'ADMIN')")
    fun getSquad(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
    ): List<SquadAthleteResponse> {
        val coach = coachAuthService.resolveCoach(jwt)
        return coachSquadService.getSquad(teamId, coach.id!!)
    }

    @PutMapping("/my-teams/{teamId}/squad/{athleteId}/clinical-status")
    @PreAuthorize("hasAnyRole('COACH', 'ADMIN')")
    fun updateClinicalStatus(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @PathVariable athleteId: UUID,
        @Valid @RequestBody request: UpdateClinicalStatusRequest,
    ): SquadAthleteResponse {
        val coach = coachAuthService.resolveCoach(jwt)
        return coachSquadService.updateClinicalStatus(teamId, athleteId, coach.id!!, request)
    }

    @GetMapping("/my-teams/{teamId}/competition")
    @PreAuthorize("hasAnyRole('COACH', 'ADMIN')")
    fun getCompetition(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
    ): TeamCompetitionResponse? {
        val coach = coachAuthService.resolveCoach(jwt)
        return coachCompetitionService.getCompetition(teamId, coach.id!!)
    }

    @PutMapping("/my-teams/{teamId}/squad/{athleteId}")
    @PreAuthorize("hasAnyRole('COACH', 'ADMIN')")
    fun updateRosterEntry(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @PathVariable athleteId: UUID,
        @Valid @RequestBody request: UpdateRosterEntryRequest,
    ): SquadAthleteResponse {
        val coach = coachAuthService.resolveCoach(jwt)
        return coachSquadService.updateRosterEntry(teamId, athleteId, coach.id!!, request)
    }

    @PutMapping("/my-teams/{teamId}/tactics")
    @PreAuthorize("hasAnyRole('COACH', 'ADMIN')")
    fun updateTactics(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @RequestBody request: UpdateTeamTacticsRequest,
    ): TeamTacticsResponse {
        val coach = coachAuthService.resolveCoach(jwt)
        return coachSquadService.updateTactics(teamId, coach.id!!, request)
    }

    @PutMapping("/my-teams/{teamId}/nivel")
    @PreAuthorize("hasAnyRole('COACH', 'ADMIN')")
    fun updateNivel(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @RequestBody request: UpdateTeamNivelRequest,
    ): TeamNivelResponse {
        val coach = coachAuthService.resolveCoach(jwt)
        return coachSquadService.updateNivel(teamId, coach.id!!, request)
    }

    @PutMapping("/my-teams/{teamId}/competition")
    @PreAuthorize("hasAnyRole('COACH', 'ADMIN')")
    fun upsertCompetition(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @Valid @RequestBody request: UpdateCompetitionRequest,
    ): TeamCompetitionResponse {
        val coach = coachAuthService.resolveCoach(jwt)
        return coachCompetitionService.upsertCompetition(teamId, coach.id!!, request)
    }

    @DeleteMapping("/my-teams/{teamId}/competition")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAnyRole('COACH', 'ADMIN')")
    fun deleteCompetition(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
    ) {
        val coach = coachAuthService.resolveCoach(jwt)
        coachCompetitionService.deleteCompetition(teamId, coach.id!!)
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('ADMIN')")
    fun createCoach(@Valid @RequestBody request: CreateCoachRequest): CoachResponse =
        coachService.createCoach(request)

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    fun updateCoach(
        @PathVariable id: UUID,
        @Valid @RequestBody request: UpdateCoachRequest,
    ): CoachResponse = coachService.updateCoach(id, request)

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('ADMIN')")
    fun deleteCoach(@PathVariable id: UUID) = coachService.deleteCoach(id)

    @PostMapping("/{id}/create-account", "/{id}/invite")
    @PreAuthorize("hasRole('ADMIN')")
    fun invite(@PathVariable id: UUID): CoachResponse {
        coachAccountService.invite(id)
        return coachService.getCoachById(id)
    }

    @PostMapping("/{id}/resend-invite")
    @PreAuthorize("hasRole('ADMIN')")
    fun resendInvite(@PathVariable id: UUID): CoachResponse {
        coachAccountService.resendInvite(id)
        return coachService.getCoachById(id)
    }

    @PostMapping("/{id}/disable-account", "/{id}/deactivate")
    @PreAuthorize("hasRole('ADMIN')")
    fun deactivate(@PathVariable id: UUID): CoachResponse {
        coachAccountService.deactivate(id)
        return coachService.getCoachById(id)
    }

    @PostMapping("/{id}/reactivate")
    @PreAuthorize("hasRole('ADMIN')")
    fun reactivate(@PathVariable id: UUID): CoachResponse {
        coachAccountService.reactivate(id)
        return coachService.getCoachById(id)
    }
}
