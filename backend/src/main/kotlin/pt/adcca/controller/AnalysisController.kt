package pt.adcca.controller

import java.time.LocalDate
import java.util.UUID
import org.springframework.format.annotation.DateTimeFormat
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.TrainedResponse
import pt.adcca.service.AnalysisService
import pt.adcca.service.CoachAuthService

/** What was trained against what was played. Coaches of the team only. */
@RestController
@RequestMapping("/api/v1/admin/coaches/my-teams/{teamId}/analysis")
@PreAuthorize("hasAnyRole('COACH', 'ADMIN')")
class AnalysisController(
    private val coachAuthService: CoachAuthService,
    private val service: AnalysisService,
) {

    private fun me(jwt: Jwt?) = coachAuthService.resolveCoach(jwt).id!!

    @GetMapping("/trained")
    fun trained(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) from: LocalDate?,
        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) to: LocalDate?,
    ): TrainedResponse = service.trained(teamId, me(jwt), from, to)
}
