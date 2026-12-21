package pt.adcca.controller

import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.TeamGamesOverviewResponse
import pt.adcca.service.CoachAuthService
import pt.adcca.service.CoachGamesOverviewService

/** Each of the coach's teams with its last and next game, for Início. */
@RestController
@RequestMapping("/api/v1/coach/games-overview")
@PreAuthorize("hasAnyRole('COACH', 'ADMIN')")
class CoachGamesOverviewController(
    private val coachAuthService: CoachAuthService,
    private val service: CoachGamesOverviewService,
) {

    @GetMapping
    fun overview(@AuthenticationPrincipal jwt: Jwt?): List<TeamGamesOverviewResponse> =
        service.overview(coachAuthService.resolveCoach(jwt).id!!)
}
