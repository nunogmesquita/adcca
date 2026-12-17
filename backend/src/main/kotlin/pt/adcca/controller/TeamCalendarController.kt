package pt.adcca.controller

import jakarta.validation.Valid
import java.time.LocalDate
import java.util.UUID
import org.springframework.format.annotation.DateTimeFormat
import org.springframework.http.HttpStatus
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.web.bind.annotation.DeleteMapping
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.BlackoutRequest
import pt.adcca.controller.dto.BlackoutResponse
import pt.adcca.controller.dto.DeleteEventsRequest
import pt.adcca.controller.dto.GenerateTrainingsResponse
import pt.adcca.controller.dto.SavePeriodNoteRequest
import pt.adcca.controller.dto.SaveSeasonSettingsRequest
import pt.adcca.controller.dto.TeamCalendarResponse
import pt.adcca.controller.dto.TeamEventRequest
import pt.adcca.controller.dto.TeamEventResponse
import pt.adcca.controller.dto.TeamSeasonSettingsResponse
import pt.adcca.controller.dto.GameAtStakeResponse
import pt.adcca.model.enums.SeriesScope
import pt.adcca.service.AdminGamesService
import pt.adcca.service.CoachAuthService
import pt.adcca.service.TeamCalendarService

/** A team's calendar, for the coaches of that team. */
@RestController
@RequestMapping("/api/v1/admin/coaches/my-teams/{teamId}/calendar")
@PreAuthorize("hasAnyRole('COACH', 'ADMIN')")
class TeamCalendarController(
    private val adminGamesService: AdminGamesService,
    private val coachAuthService: CoachAuthService,
    private val service: TeamCalendarService,
) {

    private fun me(jwt: Jwt?) = coachAuthService.resolveCoach(jwt).id!!

    @GetMapping
    fun calendar(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) from: LocalDate,
        @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) to: LocalDate,
    ): TeamCalendarResponse = service.calendar(teamId, me(jwt), from, to)

    @GetMapping("/settings")
    fun settings(@AuthenticationPrincipal jwt: Jwt?, @PathVariable teamId: UUID): TeamSeasonSettingsResponse =
        service.settings(teamId, me(jwt))

    @PutMapping("/settings")
    fun saveSettings(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @Valid @RequestBody request: SaveSeasonSettingsRequest,
    ): TeamSeasonSettingsResponse = service.saveSettings(teamId, me(jwt), request)

    @PostMapping("/generate")
    fun generate(@AuthenticationPrincipal jwt: Jwt?, @PathVariable teamId: UUID): GenerateTrainingsResponse =
        service.generateTrainings(teamId, me(jwt))

    @PostMapping("/events")
    @ResponseStatus(HttpStatus.CREATED)
    fun createEvent(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @Valid @RequestBody request: TeamEventRequest,
    ): TeamEventResponse = service.createEvent(teamId, me(jwt), request)

    @PutMapping("/events/{eventId}")
    fun updateEvent(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @PathVariable eventId: UUID,
        @Valid @RequestBody request: TeamEventRequest,
    ): TeamEventResponse = service.updateEvent(teamId, eventId, me(jwt), request)

    /** What deleting this event would also delete: call-up, live log, effort, media. */
    @GetMapping("/events/{eventId}/at-stake")
    fun atStake(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @PathVariable eventId: UUID,
    ): GameAtStakeResponse {
        service.requireEvent(teamId, eventId, me(jwt))
        return adminGamesService.atStake(eventId)
    }

    /** Deletes several events at once, as the UT page's "Apagar selecionados". */
    @PostMapping("/events/delete")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun deleteEvents(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @Valid @RequestBody request: DeleteEventsRequest,
    ) = service.deleteEvents(teamId, request.ids.orEmpty(), me(jwt))

    @DeleteMapping("/events/{eventId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun deleteEvent(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @PathVariable eventId: UUID,
        @RequestParam(defaultValue = "ONE") scope: SeriesScope,
    ) = service.deleteEvent(teamId, eventId, me(jwt), scope)

    @PostMapping("/blackouts")
    @ResponseStatus(HttpStatus.CREATED)
    fun addBlackout(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @Valid @RequestBody request: BlackoutRequest,
    ): BlackoutResponse = service.addBlackout(teamId, me(jwt), request)

    @DeleteMapping("/blackouts/{blackoutId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun removeBlackout(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @PathVariable blackoutId: UUID,
    ) = service.removeBlackout(teamId, blackoutId, me(jwt))

    @PutMapping("/notes")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun saveNote(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @Valid @RequestBody request: SavePeriodNoteRequest,
    ) = service.saveNote(teamId, me(jwt), request)
}
