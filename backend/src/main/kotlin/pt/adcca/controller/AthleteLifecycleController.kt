package pt.adcca.controller

import jakarta.validation.Valid
import java.util.UUID
import org.springframework.http.HttpStatus
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.ArchiveAthleteRequest
import pt.adcca.controller.dto.ArchiveInactiveRequest
import pt.adcca.controller.dto.ArchiveInactiveResponse
import pt.adcca.controller.dto.AthleteArchivePreview
import pt.adcca.controller.dto.ChangeGuardianRequest
import pt.adcca.controller.dto.InactiveAthleteResponse
import pt.adcca.controller.dto.AthleteEventResponse
import pt.adcca.controller.dto.toResponse
import pt.adcca.service.AthleteEventService
import pt.adcca.service.AthleteLifecycleService
import pt.adcca.service.GuardianChangeService

/** An athlete's lifecycle: history, archive, restore, change of guardian. */
@RestController
@RequestMapping("/api/v1/admin/athletes")
@PreAuthorize("hasRole('ADMIN')")
class AthleteLifecycleController(
    private val athleteEventService: AthleteEventService,
    private val athleteLifecycleService: AthleteLifecycleService,
    private val guardianChangeService: GuardianChangeService,
) {

    /** Active athletes with nothing live in the active season, for the bulk archive. */
    @GetMapping("/inactive")
    fun inactive(): List<InactiveAthleteResponse> = athleteLifecycleService.inactiveInActiveSeason()

    @PostMapping("/archive-inactive")
    fun archiveInactive(@Valid @RequestBody request: ArchiveInactiveRequest): ArchiveInactiveResponse =
        ArchiveInactiveResponse(archived = athleteLifecycleService.archiveInactive(request.athleteIds))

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

    @PutMapping("/{id}/restore")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun restore(@PathVariable id: UUID) = athleteLifecycleService.restore(id)

    @GetMapping("/{id}/history")
    fun history(@PathVariable id: UUID): List<AthleteEventResponse> =
        athleteEventService.historyOf(id).map { it.toResponse() }
}
