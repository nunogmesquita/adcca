package pt.adcca.controller

import jakarta.validation.Valid
import java.util.UUID
import org.springframework.http.HttpStatus
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.RejectEmailChangeRequest
import pt.adcca.service.familychanges.EmailChangeService
import pt.adcca.service.familychanges.FamilyChangeLogService

/** The club's side of the family change log: the bell's actions on what parents changed. */
@RestController
@RequestMapping("/api/v1/admin")
@PreAuthorize("hasRole('ADMIN')")
class FamilyChangeController(
    private val changeLog: FamilyChangeLogService,
    private val emailChangeService: EmailChangeService,
) {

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
