package pt.adcca.controller

import jakarta.validation.Valid
import java.time.LocalDate
import java.util.UUID
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.AdminTrainingResponse
import pt.adcca.controller.dto.AttendanceSheetResponse
import pt.adcca.controller.dto.GuestCandidateResponse
import pt.adcca.controller.dto.SaveAttendanceRequest
import pt.adcca.service.AdminAttendanceService
import pt.adcca.service.AttendanceService

/** The admin's Presenças page: every team's trainings, and who came to each. */
@RestController
@RequestMapping("/api/v1/admin/attendance")
@PreAuthorize("hasRole('ADMIN')")
class AdminAttendanceController(
    private val service: AdminAttendanceService,
    private val attendanceService: AttendanceService,
) {

    @GetMapping("/trainings")
    fun trainings(@RequestParam from: LocalDate, @RequestParam to: LocalDate): List<AdminTrainingResponse> =
        service.between(from, to)

    @GetMapping("/trainings/missing")
    fun missing(): List<AdminTrainingResponse> = service.missing()

    @GetMapping("/teams/{teamId}/trainings/{eventId}")
    fun training(@PathVariable teamId: UUID, @PathVariable eventId: UUID): AdminTrainingResponse =
        service.training(teamId, eventId)

    @GetMapping("/teams/{teamId}/trainings/{eventId}/sheet")
    fun sheet(@PathVariable teamId: UUID, @PathVariable eventId: UUID): AttendanceSheetResponse =
        attendanceService.sheetAsAdmin(teamId, eventId)

    @PutMapping("/teams/{teamId}/trainings/{eventId}/sheet")
    fun save(
        @PathVariable teamId: UUID,
        @PathVariable eventId: UUID,
        @Valid @RequestBody request: SaveAttendanceRequest,
    ): AttendanceSheetResponse = attendanceService.saveAsAdmin(teamId, eventId, request)

    @GetMapping("/teams/{teamId}/guest-candidates")
    fun guestCandidates(
        @PathVariable teamId: UUID,
        @RequestParam(required = false) q: String?,
    ): List<GuestCandidateResponse> = attendanceService.guestCandidatesAsAdmin(teamId, q)
}
