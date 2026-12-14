package pt.adcca.controller

import java.util.UUID
import org.springframework.http.HttpStatus
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.AdminNotificationsResponse
import pt.adcca.service.discounts.DiscountClaimKind
import pt.adcca.service.discounts.DiscountClaimService
import pt.adcca.service.notifications.AdminNotificationService

/** Feeds the admin notification bell. */
@RestController
@RequestMapping("/api/v1/admin/notifications")
class AdminNotificationController(
    private val adminNotificationService: AdminNotificationService,
    private val discountClaimService: DiscountClaimService,
) {

    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    fun getNotifications(): AdminNotificationsResponse = adminNotificationService.getNotifications()

    /** The admin found the declared sibling or coach parent does not exist: no discount, item gone. */
    @PostMapping("/discount-claims/{athleteId}/{kind}/reject")
    @PreAuthorize("hasRole('ADMIN')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun rejectDiscountClaim(@PathVariable athleteId: UUID, @PathVariable kind: DiscountClaimKind) =
        discountClaimService.resolve(athleteId, kind)

    /** The admin confirmed the parent's "filho/a de educador/a": the discount stays, item gone. */
    @PostMapping("/discount-claims/{athleteId}/EDUCATOR_CHILD/confirm")
    @PreAuthorize("hasRole('ADMIN')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun confirmEducatorChildClaim(@PathVariable athleteId: UUID) =
        discountClaimService.confirmEducatorChild(athleteId)
}
