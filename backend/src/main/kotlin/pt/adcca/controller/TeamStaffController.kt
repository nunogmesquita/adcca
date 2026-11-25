package pt.adcca.controller

import jakarta.validation.Valid
import java.util.UUID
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
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.AddStaffMemberRequest
import pt.adcca.controller.dto.CreateStaffPersonRequest
import pt.adcca.controller.dto.SetStaffFunctionsRequest
import pt.adcca.controller.dto.StaffCandidateResponse
import pt.adcca.controller.dto.TeamStaffMemberResponse
import pt.adcca.service.CoachAuthService
import pt.adcca.service.TeamStaffService

/** A team's technical staff, managed by the coaches of that team. */
@RestController
@RequestMapping("/api/v1/admin/coaches/my-teams/{teamId}/staff")
class TeamStaffController(
    private val coachAuthService: CoachAuthService,
    private val teamStaffService: TeamStaffService,
) {

    @GetMapping
    @PreAuthorize("hasAnyRole('COACH', 'ADMIN')")
    fun listStaff(@AuthenticationPrincipal jwt: Jwt?, @PathVariable teamId: UUID): List<TeamStaffMemberResponse> =
        teamStaffService.list(teamId, coachAuthService.resolveCoach(jwt).id!!)

    @GetMapping("/candidates")
    @PreAuthorize("hasAnyRole('COACH', 'ADMIN')")
    fun staffCandidates(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @RequestParam(required = false) q: String?,
    ): List<StaffCandidateResponse> =
        teamStaffService.candidates(teamId, coachAuthService.resolveCoach(jwt).id!!, q, isAdmin())

    @PostMapping
    @PreAuthorize("hasAnyRole('COACH', 'ADMIN')")
    fun addStaff(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @Valid @RequestBody request: AddStaffMemberRequest,
    ): List<TeamStaffMemberResponse> =
        teamStaffService.add(teamId, coachAuthService.resolveCoach(jwt).id!!, request, isAdmin())

    @PostMapping("/new-person")
    @PreAuthorize("hasAnyRole('COACH', 'ADMIN')")
    fun createStaffPerson(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @Valid @RequestBody request: CreateStaffPersonRequest,
    ): List<TeamStaffMemberResponse> =
        teamStaffService.createPerson(teamId, coachAuthService.resolveCoach(jwt).id!!, request)

    @PutMapping("/{personId}/functions")
    @PreAuthorize("hasAnyRole('COACH', 'ADMIN')")
    fun setStaffFunctions(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @PathVariable personId: UUID,
        @Valid @RequestBody request: SetStaffFunctionsRequest,
    ): List<TeamStaffMemberResponse> =
        teamStaffService.setFunctions(teamId, coachAuthService.resolveCoach(jwt).id!!, personId, request.functions)

    @DeleteMapping("/{personId}")
    @PreAuthorize("hasAnyRole('COACH', 'ADMIN')")
    fun removeStaff(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @PathVariable personId: UUID,
    ): List<TeamStaffMemberResponse> =
        teamStaffService.remove(teamId, coachAuthService.resolveCoach(jwt).id!!, personId, isAdmin())

    private fun isAdmin(): Boolean =
        org.springframework.security.core.context.SecurityContextHolder.getContext().authentication
            ?.authorities?.any { it.authority == "ROLE_ADMIN" } == true
}
