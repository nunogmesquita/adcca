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
import pt.adcca.controller.dto.CreateParentRequest
import pt.adcca.controller.dto.ParentDetailResponse
import pt.adcca.controller.dto.ParentListResponse
import pt.adcca.controller.dto.ParentSearchResponse
import pt.adcca.controller.dto.PermanentDeletionResponse
import pt.adcca.controller.dto.UpdateParentRequest
import pt.adcca.service.CoachScopeService
import pt.adcca.service.ParentService
import pt.adcca.service.PermanentDeletionService
import pt.adcca.service.SeasonService

@RestController
@RequestMapping("/api/v1/admin/parents")
class ParentController(
    private val coachScopeService: CoachScopeService,
    private val parentService: ParentService,
    private val seasonService: SeasonService,
    private val permanentDeletionService: PermanentDeletionService,
) {

    @GetMapping
    fun listParents(
        @RequestParam(required = false, defaultValue = "false") includeDeleted: Boolean,
        @RequestParam(required = false) season: String?,
        @RequestParam(required = false, defaultValue = "false") campOnly: Boolean,
    ): List<ParentListResponse> {
        val activeSeason = seasonService.getActiveSeason().name
        val targetSeason = season ?: activeSeason
        val parents = parentService.getParents(
            includeDeleted,
            targetSeason,
            historical = targetSeason != activeSeason,
            campOnly = campOnly,
        )
        val scope = coachScopeService.currentScope() ?: return parents
        return parents.filter { UUID.fromString(it.id) in scope.parentIds }.map { it.forCoach(scope) }
    }

    @GetMapping("/search")
    fun searchParents(
        @RequestParam query: String,
        @RequestParam(required = false, defaultValue = "false") includeDeleted: Boolean,
    ): List<ParentSearchResponse> {
        return parentService.searchParents(query, includeDeleted)
    }

    @GetMapping("/{id}")
    fun getParent(
        @PathVariable id: UUID,
        @RequestParam(required = false, defaultValue = "false") includeDeleted: Boolean,
    ): ParentDetailResponse {
        val scope = coachScopeService.currentScope() ?: return parentService.getParentById(id, includeDeleted)
        scope.requireParent(id)
        return parentService.getParentById(id, includeDeleted).forCoach(scope)
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('ADMIN')")
    fun createParent(@Valid @RequestBody request: CreateParentRequest): ParentDetailResponse {
        return parentService.createParent(request)
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    fun updateParent(
        @PathVariable id: UUID,
        @Valid @RequestBody request: UpdateParentRequest,
    ): ParentDetailResponse {
        return parentService.updateParent(id, request)
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('ADMIN')")
    fun deleteParent(@PathVariable id: UUID) {
        parentService.softDeleteParent(id)
    }

    /** Removes an archived parent (and its athletes) for good, or anonymizes what records still need. */
    @DeleteMapping("/{id}/permanent")
    @PreAuthorize("hasRole('ADMIN')")
    fun deleteParentPermanently(@PathVariable id: UUID): PermanentDeletionResponse =
        PermanentDeletionResponse(permanentDeletionService.deleteParent(id).name)

    @PutMapping("/{id}/restore")
    @PreAuthorize("hasRole('ADMIN')")
    fun restoreParent(@PathVariable id: UUID): ParentDetailResponse {
        return parentService.restoreParent(id)
    }
}
