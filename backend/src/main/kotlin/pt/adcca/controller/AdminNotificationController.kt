package pt.adcca.controller

import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.AdminNotificationsResponse
import pt.adcca.service.notifications.AdminNotificationService

/** Feeds the admin notification bell. */
@RestController
@RequestMapping("/api/v1/admin/notifications")
class AdminNotificationController(
    private val adminNotificationService: AdminNotificationService,
) {

    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    fun getNotifications(): AdminNotificationsResponse = adminNotificationService.getNotifications()
}
