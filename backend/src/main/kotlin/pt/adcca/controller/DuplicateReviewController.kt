package pt.adcca.controller

import jakarta.validation.Valid
import org.springframework.http.HttpStatus
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.DuplicateReviewResponse
import pt.adcca.controller.dto.ReassignEnrollmentRequest
import pt.adcca.service.AdminEnrollmentService
import pt.adcca.service.identity.DuplicateReviewService
import java.util.UUID

/**
 * Admin endpoints for resolving suspected-duplicate athletes: listing the pending queue,
 * reassigning an enrollment, and resolving/dismissing a review.
 */
@RestController
@RequestMapping("/api/v1/admin")
class DuplicateReviewController(
    private val adminEnrollmentService: AdminEnrollmentService,
    private val duplicateReviewService: DuplicateReviewService,
) {

    @GetMapping("/duplicate-reviews")
    @PreAuthorize("hasRole('ADMIN')")
    fun listPending(): List<DuplicateReviewResponse> = duplicateReviewService.listPending()

    @PostMapping("/duplicate-reviews/{id}/resolve")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('ADMIN')")
    fun resolve(@PathVariable id: UUID) = duplicateReviewService.resolve(id)

    @PostMapping("/duplicate-reviews/{id}/dismiss")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('ADMIN')")
    fun dismiss(@PathVariable id: UUID) = duplicateReviewService.dismiss(id)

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
