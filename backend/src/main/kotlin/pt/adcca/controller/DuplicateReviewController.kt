package pt.adcca.controller

import jakarta.validation.Valid
import org.springframework.http.HttpStatus
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.ReassignEnrollmentRequest
import pt.adcca.service.AdminEnrollmentService
import java.util.UUID

/**
 * Admin endpoints for resolving suspected-duplicate athletes. Reassignment lives here (rather than
 * on AthleteController) to keep controllers cohesive; review list/resolve/dismiss are added later.
 */
@RestController
@RequestMapping("/api/v1/admin")
class DuplicateReviewController(
    private val adminEnrollmentService: AdminEnrollmentService,
) {

    @PostMapping("/enrollments/{id}/reassign")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('ADMIN')")
    fun reassignEnrollment(
        @PathVariable id: UUID,
        @Valid @RequestBody request: ReassignEnrollmentRequest,
    ) = adminEnrollmentService.reassignEnrollment(
        enrollmentId = id,
        targetAthleteId = UUID.fromString(request.targetAthleteId),
    )
}
