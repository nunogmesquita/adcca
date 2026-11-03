package pt.adcca.controller

import java.util.UUID
import org.springframework.http.HttpStatus
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.PlaybookResponse
import pt.adcca.controller.dto.PlaybookSourceResponse
import pt.adcca.controller.dto.SavePlaybookRequest
import pt.adcca.service.CoachAuthService
import pt.adcca.service.PlaybookService

/** A futsal team's Caderno Tático, for the coaches of that team. */
@RestController
@RequestMapping("/api/v1/admin/coaches/my-teams/{teamId}/playbook")
@PreAuthorize("hasAnyRole('COACH', 'ADMIN')")
class PlaybookController(
    private val coachAuthService: CoachAuthService,
    private val service: PlaybookService,
) {

    private fun me(jwt: Jwt?) = coachAuthService.resolveCoach(jwt).id!!

    @GetMapping
    fun get(@AuthenticationPrincipal jwt: Jwt?, @PathVariable teamId: UUID): PlaybookResponse =
        service.get(teamId, me(jwt))

    @PutMapping
    fun save(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @RequestBody request: SavePlaybookRequest,
    ): PlaybookResponse = service.save(teamId, me(jwt), request)

    @GetMapping("/sources")
    fun sources(@AuthenticationPrincipal jwt: Jwt?, @PathVariable teamId: UUID): List<PlaybookSourceResponse> =
        service.sources(teamId, me(jwt))

    @PostMapping("/copy")
    @ResponseStatus(HttpStatus.CREATED)
    fun copy(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @RequestParam from: UUID,
    ): PlaybookResponse = service.copy(teamId, me(jwt), from)
}
