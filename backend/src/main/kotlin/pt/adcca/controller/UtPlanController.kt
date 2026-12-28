package pt.adcca.controller

import java.util.UUID
import org.springframework.http.HttpStatus
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.web.bind.annotation.DeleteMapping
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.PlanResponse
import pt.adcca.controller.dto.SavePlanRequest
import pt.adcca.service.CoachAuthService
import pt.adcca.service.UtPlanService

/** A training session's plan. */
@RestController
@PreAuthorize("hasAnyRole('COACH', 'ADMIN')")
class UtPlanController(
    private val coachAuthService: CoachAuthService,
    private val plans: UtPlanService,
) {

    private fun me(jwt: Jwt?): UUID = coachAuthService.resolveCoach(jwt).id!!

    @GetMapping("/api/v1/admin/coaches/my-teams/{teamId}/calendar/events/{eventId}/plan")
    fun plan(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @PathVariable eventId: UUID,
    ): PlanResponse =
        plans.get(teamId, eventId, me(jwt))

    @PutMapping("/api/v1/admin/coaches/my-teams/{teamId}/calendar/events/{eventId}/plan")
    fun savePlan(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @PathVariable eventId: UUID,
        @RequestBody request: SavePlanRequest,
    ): PlanResponse = plans.save(teamId, eventId, me(jwt), request)

    @DeleteMapping("/api/v1/admin/coaches/my-teams/{teamId}/calendar/events/{eventId}/plan")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun deletePlan(@AuthenticationPrincipal jwt: Jwt?, @PathVariable teamId: UUID, @PathVariable eventId: UUID) =
        plans.delete(teamId, eventId, me(jwt))
}
