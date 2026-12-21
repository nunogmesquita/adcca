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
import pt.adcca.controller.dto.ChooseResultRequest
import pt.adcca.controller.dto.GameEventDto
import pt.adcca.controller.dto.LiveGameResponse
import pt.adcca.controller.dto.RecordingLockResponse
import pt.adcca.controller.dto.SendGameEventsRequest
import pt.adcca.controller.dto.TakeLockRequest
import pt.adcca.service.CoachAuthService
import pt.adcca.service.LiveGameService

/** The live game of a calendar event: its log, and who is recording it. */
@RestController
@RequestMapping("/api/v1/admin/coaches/my-teams/{teamId}/calendar/events/{eventId}/live")
@PreAuthorize("hasAnyRole('COACH', 'ADMIN')")
class LiveGameController(
    private val coachAuthService: CoachAuthService,
    private val service: LiveGameService,
) {

    private fun me(jwt: Jwt?) = coachAuthService.resolveCoach(jwt).id!!

    @GetMapping
    fun live(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @PathVariable eventId: UUID,
        @RequestParam(required = false) deviceId: String?,
    ): LiveGameResponse = service.live(teamId, eventId, me(jwt), deviceId)

    @PostMapping("/lock")
    fun takeLock(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @PathVariable eventId: UUID,
        @RequestBody request: TakeLockRequest,
    ): RecordingLockResponse = service.takeLock(teamId, eventId, me(jwt), request.deviceId, request.takeOver == true)

    @PutMapping("/lock")
    fun heartbeat(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @PathVariable eventId: UUID,
        @RequestParam deviceId: String?,
    ): RecordingLockResponse = service.heartbeat(teamId, eventId, me(jwt), deviceId)

    @DeleteMapping("/lock")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun release(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @PathVariable eventId: UUID,
        @RequestParam deviceId: String?,
    ) = service.releaseLock(teamId, eventId, me(jwt), deviceId)

    @PostMapping("/events")
    fun append(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @PathVariable eventId: UUID,
        @RequestBody request: SendGameEventsRequest,
    ) = service.append(teamId, eventId, me(jwt), request.deviceId, request.events.orEmpty())

    @PutMapping("/events/{lineId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun correct(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @PathVariable eventId: UUID,
        @PathVariable lineId: UUID,
        @RequestParam deviceId: String?,
        @RequestBody line: GameEventDto,
    ) = service.correct(teamId, eventId, me(jwt), deviceId, lineId, line)

    @DeleteMapping("/events")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun reset(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @PathVariable eventId: UUID,
        @RequestParam deviceId: String?,
    ) = service.reset(teamId, eventId, me(jwt), deviceId)

    /** Which result the game keeps when the typed one and the live record differ. */
    @PutMapping("/result-source")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun chooseResult(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @PathVariable eventId: UUID,
        @RequestBody request: ChooseResultRequest,
    ) = service.chooseResult(teamId, eventId, me(jwt), request.source)

    /** Ends a game left running, from the coach's alerts rather than the live page. */
    @PostMapping("/finish")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun finish(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @PathVariable eventId: UUID,
    ) = service.finish(teamId, eventId, me(jwt))

    @DeleteMapping("/events/{lineId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun remove(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @PathVariable eventId: UUID,
        @PathVariable lineId: UUID,
        @RequestParam deviceId: String?,
    ) = service.remove(teamId, eventId, me(jwt), deviceId, lineId)
}
