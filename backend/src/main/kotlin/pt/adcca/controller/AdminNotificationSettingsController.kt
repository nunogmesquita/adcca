package pt.adcca.controller

import jakarta.validation.Valid
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.AdminNotificationPreferenceDto
import pt.adcca.controller.dto.AdminNotificationSettingsResponse
import pt.adcca.model.AdminNotificationPreference
import pt.adcca.service.EmailService
import pt.adcca.service.notifications.AdminNotificationEmailer
import pt.adcca.service.notifications.AdminNotificationPreferenceService

/** Configurações > Notificações: per kind, whether the bell shows it and whether the club is emailed. */
@RestController
@RequestMapping("/api/v1/admin/settings/notifications")
@PreAuthorize("hasRole('ADMIN')")
class AdminNotificationSettingsController(
    private val preferences: AdminNotificationPreferenceService,
    private val emailer: AdminNotificationEmailer,
    private val emailService: EmailService,
) {

    @GetMapping
    fun get(): AdminNotificationSettingsResponse = response(preferences.all())

    /** Saves the kinds sent (one switch at a time, or all); the others keep their choice. */
    @PutMapping
    fun update(
        @Valid @RequestBody request: List<AdminNotificationPreferenceDto>,
    ): AdminNotificationSettingsResponse {
        val before = preferences.emailed()
        val saved = preferences.save(
            request.map { AdminNotificationPreference(kind = it.kind, inBell = it.inBell, byEmail = it.byEmail) },
        )
        emailer.choicesChanged(before, preferences.emailed())
        return response(saved)
    }

    private fun response(all: List<AdminNotificationPreference>) =
        AdminNotificationSettingsResponse(emailService.notificationAddress(), all.map { it.toDto() })
}

private fun AdminNotificationPreference.toDto() = AdminNotificationPreferenceDto(kind, inBell, byEmail)
