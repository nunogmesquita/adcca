package pt.adcca.controller

import jakarta.validation.Valid
import java.util.UUID
import org.springframework.http.HttpStatus
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.web.bind.annotation.DeleteMapping
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.AddCoGuardianRequest
import pt.adcca.controller.dto.CoGuardianResponse
import pt.adcca.service.CoGuardianService

/** Admin-only: who besides the main guardian may follow an athlete in the parent portal. */
@RestController
@RequestMapping("/api/v1/admin/athletes/{athleteId}/co-guardians")
@PreAuthorize("hasRole('ADMIN')")
class CoGuardianController(
    private val coGuardianService: CoGuardianService,
) {

    @GetMapping
    fun list(@PathVariable athleteId: UUID): List<CoGuardianResponse> = coGuardianService.list(athleteId)

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    fun add(@PathVariable athleteId: UUID, @Valid @RequestBody request: AddCoGuardianRequest): CoGuardianResponse =
        coGuardianService.add(athleteId, request)

    @DeleteMapping("/{parentId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun remove(@PathVariable athleteId: UUID, @PathVariable parentId: UUID) =
        coGuardianService.remove(athleteId, parentId)

    @PostMapping("/{parentId}/promote")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun promote(@PathVariable athleteId: UUID, @PathVariable parentId: UUID) =
        coGuardianService.promote(athleteId, parentId)
}
