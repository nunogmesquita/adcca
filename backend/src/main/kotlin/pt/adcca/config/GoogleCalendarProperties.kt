package pt.adcca.config

import org.springframework.boot.context.properties.ConfigurationProperties

@ConfigurationProperties(prefix = "app.google-calendar")
data class GoogleCalendarProperties(
    /** Whether Google Calendar integration is enabled */
    val enabled: Boolean = false,
    /** AWS SSM Parameter Store name containing the service account JSON credentials (SecureString) */
    val credentialsParameterName: String = "",
    /** Sports that get per-team calendars (e.g. Futsal, Voleibol) */
    val calendarSports: List<String> = listOf("Futsal", "Voleibol"),
    /** Application name used in Google API requests */
    val applicationName: String = "ADCCA",
)
