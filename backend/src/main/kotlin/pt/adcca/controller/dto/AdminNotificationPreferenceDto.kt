package pt.adcca.controller.dto

import pt.adcca.model.AdminNotificationKind

/** One kind of bell notification: shown in the bell, and emailed to the club's notification address. */
data class AdminNotificationPreferenceDto(
    val kind: AdminNotificationKind,
    val inBell: Boolean,
    val byEmail: Boolean,
)

/** Configurações > Notificações: every kind with its choices, and where the emails go. */
data class AdminNotificationSettingsResponse(
    /** Null when this environment sends no email. */
    val emailRecipient: String?,
    val kinds: List<AdminNotificationPreferenceDto>,
)
