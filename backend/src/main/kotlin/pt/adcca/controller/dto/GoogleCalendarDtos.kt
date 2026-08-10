package pt.adcca.controller.dto

import jakarta.validation.constraints.Email
import jakarta.validation.constraints.NotBlank

data class GoogleCalendarSettingsResponse(
    val enabled: Boolean,
    val revokeCalendarOnCancel: Boolean,
    val calendarSports: List<String>,
)

data class UpdateRevokeSettingRequest(
    val revokeCalendarOnCancel: Boolean,
)

data class GoogleCalendarEditorResponse(
    val id: String,
    val email: String,
)

data class AddEditorRequest(
    @field:NotBlank(message = "Email é obrigatório")
    @field:Email(message = "Email inválido")
    val email: String,
)

data class TeamCalendarResponse(
    val teamId: String,
    val teamName: String,
    val sport: String,
    val level: String,
    val googleCalendarId: String?,
    val googleCalendarUrl: String?,
    val sharedEmails: List<SharedEmailResponse>,
)

data class SharedEmailResponse(
    val email: String,
    val role: String,
)

data class ShareCalendarRequest(
    @field:NotBlank(message = "Email é obrigatório")
    @field:Email(message = "Email inválido")
    val email: String,
)

data class SeasonCalendarResponse(
    val seasonId: String,
    val seasonName: String,
    val googleCalendarId: String?,
    val googleCalendarUrl: String?,
    val sharedCount: Int,
)
