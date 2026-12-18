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
import pt.adcca.controller.dto.MyTeamAccessResponse
import pt.adcca.controller.dto.SquadAthleteResponse
import pt.adcca.controller.dto.CompetitionRequest
import pt.adcca.controller.dto.TeamCompetitionResponse
import pt.adcca.controller.dto.UpdateCoachRequest
import pt.adcca.service.CoachAccountService
import pt.adcca.service.CoachAuthService
import pt.adcca.service.CoachCompetitionService
import pt.adcca.service.CoachService
import pt.adcca.service.CoachTeamAccess
import pt.adcca.service.CoachTeamsService
import pt.adcca.service.TeamAccess
import pt.adcca.service.CoachSquadService
import pt.adcca.service.TeamService
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.repository.TeamRepository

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
    private val coachTeamAccess: CoachTeamAccess,
    private val teamRepository: TeamRepository,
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

    /** The season's teams of the coach's sports run by other coaches, which the coach reads only. */
    @GetMapping("/my-teams/others")
    @PreAuthorize("hasAnyRole('COACH', 'ADMIN')")
    fun getOtherTeams(
        @AuthenticationPrincipal jwt: Jwt?,
        @RequestParam(required = false) season: String?,
    ): List<MyTeamResponse> = teamService.getTeamsByCoach(
        coachAuthService.resolveCoach(jwt).id!!,
        season,
        others = true,
    )

    /** Whether the coach may change the team, or only read it (another coach's team, or a past season). */
    @GetMapping("/my-teams/{teamId}/access")
    @PreAuthorize("hasAnyRole('COACH', 'ADMIN')")
    fun getAccess(@AuthenticationPrincipal jwt: Jwt?, @PathVariable teamId: UUID): MyTeamAccessResponse {
        val coachId = coachAuthService.resolveCoach(jwt).id!!
        val team = teamRepository.findByIdWithDetails(teamId)
            ?: throw NotFoundException(Messages.TEAM_NOT_FOUND.format(teamId))
        coachTeamAccess.require(team, coachId, TeamAccess.READ)
        return MyTeamAccessResponse(editable = coachTeamAccess.canWrite(team, coachId))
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

    /** The team's competitions of its season, in the order they were added, with each league's table. */
    @GetMapping("/my-teams/{teamId}/competitions")
    @PreAuthorize("hasAnyRole('COACH', 'ADMIN')")
    fun listCompetitions(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
    ): List<TeamCompetitionResponse> =
        coachCompetitionService.list(teamId, coachAuthService.resolveCoach(jwt).id!!)

    @PostMapping("/my-teams/{teamId}/competitions")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('COACH', 'ADMIN')")
    fun createCompetition(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @Valid @RequestBody request: CompetitionRequest,
    ): TeamCompetitionResponse = coachCompetitionService.create(
        teamId,
        coachAuthService.resolveCoach(jwt).id!!,
        request,
    )

    @PutMapping("/my-teams/{teamId}/competitions/{competitionId}")
    @PreAuthorize("hasAnyRole('COACH', 'ADMIN')")
    fun updateCompetition(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @PathVariable competitionId: UUID,
        @Valid @RequestBody request: CompetitionRequest,
    ): TeamCompetitionResponse =
        coachCompetitionService.update(teamId, coachAuthService.resolveCoach(jwt).id!!, competitionId, request)

    @DeleteMapping("/my-teams/{teamId}/competitions/{competitionId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAnyRole('COACH', 'ADMIN')")
    fun deleteCompetition(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @PathVariable competitionId: UUID,
    ) = coachCompetitionService.delete(teamId, coachAuthService.resolveCoach(jwt).id!!, competitionId)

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

    @PostMapping("/{id}/invite")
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

    @PostMapping("/{id}/deactivate")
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
