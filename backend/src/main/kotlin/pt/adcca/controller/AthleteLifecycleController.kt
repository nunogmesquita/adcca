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
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.ArchiveAthleteRequest
import pt.adcca.controller.dto.ArchiveInactiveRequest
import pt.adcca.controller.dto.ArchiveInactiveResponse
import pt.adcca.controller.dto.AthleteArchivePreview
import pt.adcca.controller.dto.ChangeGuardianRequest
import pt.adcca.controller.dto.InactiveAthleteResponse
import pt.adcca.controller.dto.PermanentDeletionResponse
import pt.adcca.controller.dto.AthleteEventResponse
import pt.adcca.controller.dto.toResponse
import pt.adcca.service.AthleteEventService
import pt.adcca.service.AthleteLifecycleService
import pt.adcca.service.GuardianChangeService
import pt.adcca.service.PermanentDeletionService

/** An athlete's lifecycle: history, archive, restore, change of guardian. */
@RestController
@RequestMapping("/api/v1/admin/athletes")
@PreAuthorize("hasRole('ADMIN')")
class AthleteLifecycleController(
    private val athleteEventService: AthleteEventService,
    private val athleteLifecycleService: AthleteLifecycleService,
    private val guardianChangeService: GuardianChangeService,
    private val permanentDeletionService: PermanentDeletionService,
) {

    /** Active athletes with nothing live in the active season, for the bulk archive. */
    /** Athletes with nothing live in [season] (the active season when left out). */
    @GetMapping("/inactive")
    fun inactive(@RequestParam(required = false) season: String?): List<InactiveAthleteResponse> =
        athleteLifecycleService.inactiveIn(season)

    @PostMapping("/archive-inactive")
    fun archiveInactive(
        @Valid @RequestBody request: ArchiveInactiveRequest,
        @RequestParam(required = false) season: String?,
    ): ArchiveInactiveResponse =
        ArchiveInactiveResponse(archived = athleteLifecycleService.archiveInactive(request.athleteIds, season))

    /** What leaving [season] cancels, without archiving the athlete. */
    @GetMapping("/{id}/season-cancel-preview")
    fun seasonCancelPreview(@PathVariable id: UUID, @RequestParam season: String): AthleteArchivePreview =
        athleteLifecycleService.seasonCancelPreview(id, season)

    /** Cancels the athlete's live enrollments in [season] with the given invoice decisions; no archive. */
    @PostMapping("/{id}/cancel-season")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun cancelSeason(
        @PathVariable id: UUID,
        @RequestParam season: String,
        @Valid @RequestBody(required = false) request: ArchiveAthleteRequest?,
    ) = athleteLifecycleService.cancelSeason(id, season, request ?: ArchiveAthleteRequest())

    @GetMapping("/{id}/archive-preview")
    fun archivePreview(@PathVariable id: UUID): AthleteArchivePreview = athleteLifecycleService.archivePreview(id)

    /** Cancels the live enrollments with the given invoice decisions, then archives. */
    @PostMapping("/{id}/archive")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun archive(@PathVariable id: UUID, @Valid @RequestBody(required = false) request: ArchiveAthleteRequest?) =
        athleteLifecycleService.archive(id, request ?: ArchiveAthleteRequest())

    /** Moves the athlete to another guardian, existing or created on the spot. */
    @PutMapping("/{id}/parent")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun changeGuardian(@PathVariable id: UUID, @Valid @RequestBody request: ChangeGuardianRequest) =
        guardianChangeService.changeGuardian(id, request)

    /** Removes an archived athlete for good, or anonymizes it when records still need it. */
    @DeleteMapping("/{id}/permanent")
    fun deletePermanently(@PathVariable id: UUID): PermanentDeletionResponse =
        PermanentDeletionResponse(permanentDeletionService.deleteAthlete(id).name)

    @PutMapping("/{id}/restore")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun restore(@PathVariable id: UUID) = athleteLifecycleService.restore(id)

    @GetMapping("/{id}/history")
    fun history(@PathVariable id: UUID): List<AthleteEventResponse> =
        athleteEventService.historyOf(id).map { it.toResponse() }
}
