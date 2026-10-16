package pt.adcca.controller

import jakarta.validation.Valid
import java.util.UUID
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.CallUpResponse
import pt.adcca.controller.dto.SaveCallUpRequest
import pt.adcca.service.CallUpService
import pt.adcca.service.CoachAuthService

/** The call-up of a game, for the coaches of the team. */
@RestController
@RequestMapping("/api/v1/admin/coaches/my-teams/{teamId}/calendar/events/{eventId}/call-up")
@PreAuthorize("hasAnyRole('COACH', 'ADMIN')")
class CallUpController(
    private val coachAuthService: CoachAuthService,
    private val service: CallUpService,
) {

    @GetMapping
    fun get(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @PathVariable eventId: UUID,
    ): CallUpResponse = service.get(teamId, eventId, coachAuthService.resolveCoach(jwt).id!!)

    @PutMapping
    fun save(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @PathVariable eventId: UUID,
        @Valid @RequestBody request: SaveCallUpRequest,
    ): CallUpResponse = service.save(teamId, eventId, coachAuthService.resolveCoach(jwt).id!!, request)
}
