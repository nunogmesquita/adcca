package pt.adcca.controller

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
import pt.adcca.controller.dto.ImportSourceResponse
import pt.adcca.controller.dto.SaveWarmupRequest
import pt.adcca.controller.dto.WarmupResponse
import pt.adcca.service.CoachAuthService
import pt.adcca.service.WarmupService

/** A team's warm-up, and one game's own version with `eventId`, for the coaches of that team. */
@RestController
@RequestMapping("/api/v1/admin/coaches/my-teams/{teamId}/warmup")
@PreAuthorize("hasAnyRole('COACH', 'ADMIN')")
class WarmupController(
    private val coachAuthService: CoachAuthService,
    private val service: WarmupService,
) {

    private fun me(jwt: Jwt?) = coachAuthService.resolveCoach(jwt).id!!

    @GetMapping
    fun get(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @RequestParam(required = false) eventId: UUID?,
    ): WarmupResponse = service.get(teamId, me(jwt), eventId)

    @PutMapping
    fun save(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @RequestParam(required = false) eventId: UUID?,
        @RequestBody request: SaveWarmupRequest,
    ): WarmupResponse = service.save(teamId, me(jwt), request, eventId)

    @GetMapping("/sources")
    fun sources(@AuthenticationPrincipal jwt: Jwt?, @PathVariable teamId: UUID): List<ImportSourceResponse> =
        service.sources(teamId, me(jwt))

    /** Replaces the team's warm-up with a copy of the warm-up of team [from]. */
    @PostMapping("/copy")
    fun copy(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @RequestParam from: UUID,
    ): WarmupResponse = service.copy(teamId, me(jwt), from)

    @DeleteMapping("/override")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun deleteOverride(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @RequestParam eventId: UUID,
    ) = service.deleteOverride(teamId, me(jwt), eventId)
}
