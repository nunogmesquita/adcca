package pt.adcca.controller

import java.util.UUID
import org.springframework.http.HttpStatus
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.ApproveCoachChildClaimRequest
import pt.adcca.service.CoachChildClaimService

/** Admin endpoints to settle a parent's coach-child claim. The queue is listed in the bell. */
@RestController
@RequestMapping("/api/v1/admin/coach-child-claims")
class CoachChildClaimController(
    private val coachChildClaimService: CoachChildClaimService,
) {

    @PostMapping("/{id}/approve")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('ADMIN')")
    fun approve(@PathVariable id: UUID, @RequestBody(required = false) request: ApproveCoachChildClaimRequest?) =
        coachChildClaimService.approve(id, request?.coachId)

    @PostMapping("/{id}/dismiss")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('ADMIN')")
    fun dismiss(@PathVariable id: UUID) = coachChildClaimService.dismiss(id)
}
