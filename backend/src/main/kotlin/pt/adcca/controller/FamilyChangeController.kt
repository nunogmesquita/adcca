package pt.adcca.controller

import jakarta.validation.Valid
import java.util.UUID
import org.springframework.http.HttpStatus
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.transaction.annotation.Transactional
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.FamilyChangeResponse
import pt.adcca.controller.dto.FieldChangeResponse
import pt.adcca.controller.dto.RejectEmailChangeRequest
import pt.adcca.repository.AthleteRepository
import pt.adcca.service.familychanges.EmailChangeService
import pt.adcca.service.familychanges.FamilyChangeLogService

/** The club's side of the family change log: the history on the parent page, the bell's actions. */
@RestController
@RequestMapping("/api/v1/admin")
@PreAuthorize("hasRole('ADMIN')")
class FamilyChangeController(
    private val changeLog: FamilyChangeLogService,
    private val emailChangeService: EmailChangeService,
    private val athleteRepository: AthleteRepository,
) {

    @GetMapping("/parents/{id}/changes")
    @Transactional(readOnly = true)
    fun familyChanges(@PathVariable id: UUID): List<FamilyChangeResponse> {
        val names = athleteRepository.findByParentId(id).associate { it.id to it.name }
        return changeLog.ofFamily(id).map {
            FamilyChangeResponse(
                id = it.id.toString(),
                kind = it.kind.name,
                actor = it.actor.name,
                athleteId = it.athleteId?.toString(),
                athleteName = it.athleteId?.let { a -> names[a] },
                changes = it.changes.map { c -> FieldChangeResponse(c.field, c.from, c.to) },
                outOfAgeGroup = it.outOfAgeGroup,
                requestedEmail = it.requestedEmail,
                note = it.note,
                status = it.status?.name,
                resolutionNote = it.resolutionNote,
                resolvedBy = it.resolvedBy,
                seenAt = it.seenAt?.toString(),
                createdAt = it.createdAt?.toString(),
            )
        }
    }

    @PostMapping("/parent-changes/{id}/seen")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun markSeen(@PathVariable id: UUID) = changeLog.markSeen(id)

    @PostMapping("/parent-changes/{id}/apply")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun applyEmailChange(@PathVariable id: UUID) = emailChangeService.apply(id)

    @PostMapping("/parent-changes/{id}/reject")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun rejectEmailChange(@PathVariable id: UUID, @Valid @RequestBody request: RejectEmailChangeRequest) =
        emailChangeService.reject(id, request.reason)
}
