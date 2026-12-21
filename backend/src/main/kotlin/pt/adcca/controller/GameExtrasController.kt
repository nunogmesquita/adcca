package pt.adcca.controller

import jakarta.validation.Valid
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
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.GameEffortsResponse
import pt.adcca.controller.dto.InjuryToRecordResponse
import pt.adcca.controller.dto.MediaLinkRequest
import pt.adcca.controller.dto.MediaLinkResponse
import pt.adcca.controller.dto.SaveGameEffortRequest
import pt.adcca.controller.dto.SeasonGameLogResponse
import pt.adcca.controller.dto.SeasonGameResultResponse
import pt.adcca.controller.dto.StatOverridesDto
import pt.adcca.service.CoachAuthService
import pt.adcca.service.GameExtrasService

/** Effort after a game, video links, and the logs of the season's games. */
@RestController
@RequestMapping("/api/v1/admin/coaches/my-teams/{teamId}")
@PreAuthorize("hasAnyRole('COACH', 'ADMIN')")
class GameExtrasController(
    private val coachAuthService: CoachAuthService,
    private val service: GameExtrasService,
) {

    private fun me(jwt: Jwt?) = coachAuthService.resolveCoach(jwt).id!!

    @GetMapping("/calendar/events/{eventId}/effort")
    fun efforts(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @PathVariable eventId: UUID,
    ): GameEffortsResponse =
        service.efforts(teamId, eventId, me(jwt))

    @PutMapping("/calendar/events/{eventId}/effort")
    fun saveEfforts(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @PathVariable eventId: UUID,
        @RequestBody request: SaveGameEffortRequest,
    ): GameEffortsResponse = service.saveEfforts(teamId, eventId, me(jwt), request.efforts.orEmpty())

    @GetMapping("/calendar/events/{eventId}/media")
    fun media(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @PathVariable eventId: UUID,
    ): List<MediaLinkResponse> =
        service.media(teamId, eventId, me(jwt))

    @PostMapping("/calendar/events/{eventId}/media")
    @ResponseStatus(HttpStatus.CREATED)
    fun addMedia(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @PathVariable eventId: UUID,
        @Valid @RequestBody request: MediaLinkRequest,
    ): MediaLinkResponse = service.addMedia(teamId, eventId, me(jwt), request)

    @PutMapping("/calendar/events/{eventId}/media/{linkId}")
    fun updateMedia(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @PathVariable eventId: UUID,
        @PathVariable linkId: UUID,
        @Valid @RequestBody request: MediaLinkRequest,
    ): MediaLinkResponse = service.updateMedia(teamId, eventId, linkId, me(jwt), request)

    @DeleteMapping("/calendar/events/{eventId}/media/{linkId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun removeMedia(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @PathVariable eventId: UUID,
        @PathVariable linkId: UUID,
    ) = service.removeMedia(teamId, eventId, linkId, me(jwt))

    @GetMapping("/calendar/events/{eventId}/stat-overrides")
    fun statOverrides(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @PathVariable eventId: UUID,
    ): StatOverridesDto = service.statOverrides(teamId, eventId, me(jwt))

    @PutMapping("/calendar/events/{eventId}/stat-overrides")
    fun saveStatOverrides(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @PathVariable eventId: UUID,
        @RequestBody request: StatOverridesDto,
    ): StatOverridesDto = service.saveStatOverrides(teamId, eventId, me(jwt), request)

    @GetMapping("/games/injuries-to-record")
    fun injuriesToRecord(@AuthenticationPrincipal jwt: Jwt?, @PathVariable teamId: UUID): List<InjuryToRecordResponse> =
        service.injuriesToRecord(teamId, me(jwt))

    @PostMapping("/calendar/events/{eventId}/injuries/{athleteId}/waive")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun waiveInjury(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @PathVariable eventId: UUID,
        @PathVariable athleteId: UUID,
    ) = service.waiveInjury(teamId, eventId, athleteId, me(jwt))

    @GetMapping("/games/results")
    fun seasonResults(@AuthenticationPrincipal jwt: Jwt?, @PathVariable teamId: UUID): List<SeasonGameResultResponse> =
        service.seasonResults(teamId, me(jwt))

    @GetMapping("/games/logs")
    fun seasonLogs(@AuthenticationPrincipal jwt: Jwt?, @PathVariable teamId: UUID): List<SeasonGameLogResponse> =
        service.seasonLogs(teamId, me(jwt))
}
