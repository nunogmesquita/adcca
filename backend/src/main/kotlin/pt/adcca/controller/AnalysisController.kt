package pt.adcca.controller

import java.time.LocalDate
import java.util.UUID
import org.springframework.format.annotation.DateTimeFormat
import org.springframework.http.HttpStatus
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.HalfRatingRequest
import pt.adcca.controller.dto.HalfRatingResponse
import pt.adcca.controller.dto.PlayerRatingRequest
import pt.adcca.controller.dto.PlayerRatingResponse
import pt.adcca.controller.dto.TrainedMinutesResponse
import pt.adcca.service.AnalysisService
import pt.adcca.service.CoachAuthService

/** What was trained against what was played, and the staff's ratings. Coaches of the team only. */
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
    ): TrainedMinutesResponse = service.trained(teamId, me(jwt), from, to)

    @GetMapping("/player-ratings")
    fun playerRatings(@AuthenticationPrincipal jwt: Jwt?, @PathVariable teamId: UUID): List<PlayerRatingResponse> =
        service.playerRatings(teamId, me(jwt))

    @PutMapping("/player-ratings")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun savePlayerRating(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @RequestBody request: PlayerRatingRequest,
    ) = service.savePlayerRating(teamId, me(jwt), request)

    @GetMapping("/half-ratings")
    fun halfRatings(@AuthenticationPrincipal jwt: Jwt?, @PathVariable teamId: UUID): List<HalfRatingResponse> =
        service.halfRatings(teamId, me(jwt))

    @PutMapping("/games/{eventId}/half-ratings/{half}")
    fun saveHalfRating(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @PathVariable eventId: UUID,
        @PathVariable half: Int,
        @RequestBody request: HalfRatingRequest,
    ): HalfRatingResponse = service.saveHalfRating(teamId, me(jwt), eventId, half, request)
}
