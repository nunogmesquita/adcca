package pt.adcca.controller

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
import pt.adcca.controller.dto.GamePlanResponse
import pt.adcca.controller.dto.SaveGamePlanRequest
import pt.adcca.service.CoachAuthService
import pt.adcca.service.GamePlanService

/** A futsal game's plan of moves from the team's caderno, for the coaches of that team. */
@RestController
@RequestMapping("/api/v1/admin/coaches/my-teams/{teamId}/calendar/events/{eventId}/game-plan")
@PreAuthorize("hasAnyRole('COACH', 'ADMIN')")
class GamePlanController(
    private val coachAuthService: CoachAuthService,
    private val service: GamePlanService,
) {

    private fun me(jwt: Jwt?) = coachAuthService.resolveCoach(jwt).id!!

    @GetMapping
    fun get(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @PathVariable eventId: UUID,
    ): GamePlanResponse = service.get(teamId, eventId, me(jwt))

    @PutMapping
    fun save(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @PathVariable eventId: UUID,
        @RequestBody request: SaveGamePlanRequest,
    ): GamePlanResponse = service.save(teamId, eventId, me(jwt), request)
}
