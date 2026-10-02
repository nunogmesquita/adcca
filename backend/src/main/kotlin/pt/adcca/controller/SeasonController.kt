package pt.adcca.controller

import jakarta.validation.Valid
import java.util.UUID
import org.springframework.http.HttpStatus
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.web.bind.annotation.DeleteMapping
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.AssignSeasonCoachRequest
import pt.adcca.controller.dto.CreateSeasonRequest
import pt.adcca.controller.dto.SeasonCoachResponse
import pt.adcca.controller.dto.SeasonResponse
import pt.adcca.controller.dto.UpdateSeasonRequest
import pt.adcca.service.SeasonCoachService
import pt.adcca.service.SeasonService

@RestController
@RequestMapping("/api/v1/admin/seasons")
class SeasonController(
    private val seasonService: SeasonService,
    private val seasonCoachService: SeasonCoachService,
) {

    @GetMapping
    fun listSeasons(): List<SeasonResponse> {
        return seasonService.getAllSeasons().map {
            SeasonResponse(
                id = it.id.toString(),
                name = it.name,
                isActive = it.isActive,
            )
        }
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('ADMIN')")
    fun createSeason(@Valid @RequestBody request: CreateSeasonRequest): SeasonResponse {
        val activityIds = request.activityIdsToCopy?.map { UUID.fromString(it) }
        val season = seasonService.createSeason(
            name = request.name,
            copyFromSeason = request.copyFromSeason,
            activityIdsToCopy = activityIds,
        )
        return SeasonResponse(
            id = season.id.toString(),
            name = season.name,
            isActive = season.isActive,
        )
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    fun updateSeason(
        @PathVariable id: UUID,
        @Valid @RequestBody request: UpdateSeasonRequest,
    ): SeasonResponse {
        val season = seasonService.updateSeason(
            id = id,
            name = request.name,
            googleCalendarId = request.googleCalendarId,
        )
        return SeasonResponse(
            id = season.id.toString(),
            name = season.name,
            isActive = season.isActive,
        )
    }

    @PutMapping("/{id}/activate")
    @PreAuthorize("hasRole('ADMIN')")
    fun activateSeason(@PathVariable id: UUID): SeasonResponse {
        val season = seasonService.activateSeason(id)
        return SeasonResponse(
            id = season.id.toString(),
            name = season.name,
            isActive = season.isActive,
        )
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('ADMIN')")
    fun deleteSeason(@PathVariable id: UUID) {
        seasonService.deleteSeason(id)
    }

    // --- Season-coach assignment (organizational; coaches do not auto-transition) ---

    @GetMapping("/{id}/coaches")
    @PreAuthorize("hasRole('ADMIN')")
    fun listSeasonCoaches(@PathVariable id: UUID): List<SeasonCoachResponse> =
        seasonCoachService.listCoaches(id)

    @PostMapping("/{id}/coaches")
    @PreAuthorize("hasRole('ADMIN')")
    fun assignSeasonCoach(
        @PathVariable id: UUID,
        @Valid @RequestBody request: AssignSeasonCoachRequest,
    ): List<SeasonCoachResponse> =
        seasonCoachService.assignCoach(id, UUID.fromString(request.coachId))

    @DeleteMapping("/{id}/coaches/{coachId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('ADMIN')")
    fun unassignSeasonCoach(@PathVariable id: UUID, @PathVariable coachId: UUID) {
        seasonCoachService.unassignCoach(id, coachId)
    }
}
