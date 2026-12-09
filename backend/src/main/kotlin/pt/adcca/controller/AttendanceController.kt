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
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.AttendanceSheetResponse
import pt.adcca.controller.dto.AttendanceSummaryResponse
import pt.adcca.controller.dto.AttendanceWellnessRequest
import pt.adcca.controller.dto.GuestCandidateResponse
import pt.adcca.controller.dto.SaveAttendanceRequest
import pt.adcca.service.AttendanceService
import pt.adcca.service.CoachAuthService

/** Attendance of a team's training sessions, for the coaches of that team. */
@RestController
@RequestMapping("/api/v1/admin/coaches/my-teams/{teamId}")
@PreAuthorize("hasAnyRole('COACH', 'ADMIN')")
class AttendanceController(
    private val coachAuthService: CoachAuthService,
    private val service: AttendanceService,
) {

    private fun me(jwt: Jwt?) = coachAuthService.resolveCoach(jwt).id!!

    @GetMapping("/calendar/events/{eventId}/attendance")
    fun sheet(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @PathVariable eventId: UUID,
    ): AttendanceSheetResponse = service.sheet(teamId, eventId, me(jwt))

    @PutMapping("/calendar/events/{eventId}/attendance")
    fun save(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @PathVariable eventId: UUID,
        @Valid @RequestBody request: SaveAttendanceRequest,
    ): AttendanceSheetResponse = service.save(teamId, eventId, me(jwt), request)

    @PutMapping("/calendar/events/{eventId}/attendance/wellness")
    fun wellness(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @PathVariable eventId: UUID,
        @RequestBody request: AttendanceWellnessRequest,
    ): AttendanceSheetResponse = service.setWellness(teamId, eventId, me(jwt), request.enabled)

    @GetMapping("/attendance/guest-candidates")
    fun guestCandidates(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @RequestParam(required = false) q: String?,
    ): List<GuestCandidateResponse> = service.guestCandidates(teamId, me(jwt), q)

    @GetMapping("/attendance/summary")
    fun summary(@AuthenticationPrincipal jwt: Jwt?, @PathVariable teamId: UUID): List<AttendanceSummaryResponse> =
        service.summary(teamId, me(jwt))
}
