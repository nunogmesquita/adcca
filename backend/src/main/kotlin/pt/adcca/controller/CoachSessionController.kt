package pt.adcca.controller

import java.time.LocalDate
import org.springframework.format.annotation.DateTimeFormat
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.CoachSessionResponse
import pt.adcca.service.CoachAuthService
import pt.adcca.service.CoachSessionService

/** The coach's own training sessions, across their teams. */
@RestController
@RequestMapping("/api/v1/coach/me/sessions")
@PreAuthorize("hasAnyRole('COACH', 'ADMIN')")
class CoachSessionController(
    private val coachAuthService: CoachAuthService,
    private val sessions: CoachSessionService,
) {

    @GetMapping
    fun list(
        @AuthenticationPrincipal jwt: Jwt?,
        @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) from: LocalDate,
        @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) to: LocalDate,
    ): List<CoachSessionResponse> = sessions.sessions(coachAuthService.resolveCoach(jwt).id!!, from, to)
}
