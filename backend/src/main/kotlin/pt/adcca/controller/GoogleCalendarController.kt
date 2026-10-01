package pt.adcca.controller

import jakarta.validation.Valid
import java.util.UUID
import org.springframework.http.HttpStatus
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.transaction.annotation.Transactional
import org.springframework.web.bind.annotation.DeleteMapping
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import pt.adcca.config.GoogleCalendarProperties
import pt.adcca.controller.dto.AddEditorRequest
import pt.adcca.controller.dto.GoogleCalendarEditorResponse
import pt.adcca.controller.dto.GoogleCalendarSettingsResponse
import pt.adcca.controller.dto.SeasonCalendarResponse
import pt.adcca.controller.dto.ShareCalendarRequest
import pt.adcca.controller.dto.SharedEmailResponse
import pt.adcca.controller.dto.TeamCalendarResponse
import pt.adcca.controller.dto.UpdateRevokeSettingRequest
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.GoogleCalendarEditor
import pt.adcca.repository.AssociationSettingsRepository
import pt.adcca.repository.GoogleCalendarEditorRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.TeamRepository
import pt.adcca.service.GoogleCalendarService

@RestController
@RequestMapping("/api/v1/admin/google-calendar")
@PreAuthorize("hasRole('ADMIN')")
class GoogleCalendarController(
    private val properties: GoogleCalendarProperties,
    private val settingsRepository: AssociationSettingsRepository,
    private val editorRepository: GoogleCalendarEditorRepository,
    private val teamRepository: TeamRepository,
    private val seasonRepository: SeasonRepository,
    private val googleCalendarService: GoogleCalendarService,
) {

    // --- Settings ---

    @GetMapping("/settings")
    fun getSettings(): GoogleCalendarSettingsResponse {
        val settings = settingsRepository.findById(1L).orElse(null)
        return GoogleCalendarSettingsResponse(
            enabled = properties.enabled,
            revokeCalendarOnCancel = settings?.revokeCalendarOnCancel ?: false,
            calendarSports = properties.calendarSports,
        )
    }

    @PutMapping("/settings")
    @Transactional
    fun updateSettings(@Valid @RequestBody request: UpdateRevokeSettingRequest): GoogleCalendarSettingsResponse {
        val settings = settingsRepository.findById(1L).orElseThrow()
        settings.revokeCalendarOnCancel = request.revokeCalendarOnCancel
        settingsRepository.save(settings)
        return GoogleCalendarSettingsResponse(
            enabled = properties.enabled,
            revokeCalendarOnCancel = settings.revokeCalendarOnCancel,
            calendarSports = properties.calendarSports,
        )
    }

    // --- Editors ---

    @GetMapping("/editors")
    fun getEditors(): List<GoogleCalendarEditorResponse> {
        return editorRepository.findAll().map {
            GoogleCalendarEditorResponse(id = it.id.toString(), email = it.email)
        }
    }

    @PostMapping("/editors")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    fun addEditor(@Valid @RequestBody request: AddEditorRequest): GoogleCalendarEditorResponse {
        if (editorRepository.existsByEmail(request.email)) {
            throw BadRequestException(Messages.GOOGLE_CALENDAR_EDITOR_ALREADY_EXISTS)
        }
        val editor = editorRepository.save(GoogleCalendarEditor(email = request.email.trim()))

        // Share existing team calendars with new editor
        teamRepository.findAll()
            .filter { it.googleCalendarId != null }
            .forEach { team ->
                googleCalendarService.shareWithWriter(team.googleCalendarId!!, editor.email)
            }

        // Share season calendar with new editor
        seasonRepository.findByIsActiveTrue().ifPresent { season ->
            season.googleCalendarId?.let { calId ->
                googleCalendarService.shareWithWriter(calId, editor.email)
            }
        }

        return GoogleCalendarEditorResponse(id = editor.id.toString(), email = editor.email)
    }

    @DeleteMapping("/editors/{email}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    fun removeEditor(@PathVariable email: String) {
        if (!editorRepository.existsByEmail(email)) {
            throw NotFoundException(Messages.GOOGLE_CALENDAR_EDITOR_NOT_FOUND.format(email))
        }

        // Revoke access from all calendars
        teamRepository.findAll()
            .filter { it.googleCalendarId != null }
            .forEach { team ->
                googleCalendarService.revokeAccess(team.googleCalendarId!!, email)
            }
        seasonRepository.findByIsActiveTrue().ifPresent { season ->
            season.googleCalendarId?.let { calId ->
                googleCalendarService.revokeAccess(calId, email)
            }
        }

        editorRepository.deleteByEmail(email)
    }

    // --- Team Calendar ---

    @GetMapping("/teams/{teamId}/calendar")
    fun getTeamCalendar(@PathVariable teamId: UUID): TeamCalendarResponse {
        val team = teamRepository.findByIdWithDetails(teamId)
            ?: throw NotFoundException(Messages.TEAM_NOT_FOUND.format(teamId))

        val sharedEmails = team.googleCalendarId?.let { calId ->
            googleCalendarService.listSharedEmails(calId).map {
                SharedEmailResponse(email = it.email, role = it.role)
            }
        } ?: emptyList()

        return TeamCalendarResponse(
            teamId = team.id.toString(),
            teamName = team.name,
            sport = team.activity.sport,
            level = team.activity.level,
            googleCalendarId = team.googleCalendarId,
            googleCalendarUrl = team.googleCalendarId?.let { googleCalendarService.getCalendarUrl(it) },
            sharedEmails = sharedEmails,
        )
    }

    @PostMapping("/teams/{teamId}/calendar/share")
    @Transactional
    fun shareTeamCalendar(
        @PathVariable teamId: UUID,
        @Valid @RequestBody request: ShareCalendarRequest,
    ): TeamCalendarResponse {
        val team = teamRepository.findByIdWithDetails(teamId)
            ?: throw NotFoundException(Messages.TEAM_NOT_FOUND.format(teamId))

        val calId = team.googleCalendarId
            ?: throw BadRequestException(Messages.GOOGLE_CALENDAR_TEAM_NO_CALENDAR)

        googleCalendarService.shareWithReader(calId, request.email.trim())
        return getTeamCalendar(teamId)
    }

    @DeleteMapping("/teams/{teamId}/calendar/share/{email}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun revokeTeamCalendarShare(@PathVariable teamId: UUID, @PathVariable email: String) {
        val team = teamRepository.findByIdWithDetails(teamId)
            ?: throw NotFoundException(Messages.TEAM_NOT_FOUND.format(teamId))

        val calId = team.googleCalendarId
            ?: throw BadRequestException(Messages.GOOGLE_CALENDAR_TEAM_NO_CALENDAR)

        googleCalendarService.revokeAccess(calId, email)
    }

    // --- Season Calendar ---

    @GetMapping("/season/calendar")
    fun getSeasonCalendar(): SeasonCalendarResponse {
        val season = seasonRepository.findByIsActiveTrue()
            .orElseThrow { NotFoundException(Messages.GOOGLE_CALENDAR_NO_ACTIVE_SEASON) }

        val sharedCount = season.googleCalendarId?.let { calId ->
            googleCalendarService.listSharedEmails(calId).size
        } ?: 0

        return SeasonCalendarResponse(
            seasonId = season.id.toString(),
            seasonName = season.name,
            googleCalendarId = season.googleCalendarId,
            googleCalendarUrl = season.googleCalendarId?.let { googleCalendarService.getCalendarUrl(it) },
            sharedCount = sharedCount,
        )
    }
}
