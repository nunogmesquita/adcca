package pt.adcca.controller

import java.util.UUID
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
import pt.adcca.controller.dto.MoveRequest
import pt.adcca.controller.dto.MoveResponse
import pt.adcca.controller.dto.MoveSummaryResponse
import pt.adcca.service.CoachAuthService
import pt.adcca.service.TacticalMoveService

/**
 * The club-wide library of tactical moves for the caderno, open to every coach. A move's picture, when it has
 * one instead of a drawing, goes up through the exercise diagram upload.
 */
@RestController
@RequestMapping("/api/v1/coach/moves")
@PreAuthorize("hasAnyRole('COACH', 'ADMIN')")
class TacticalMoveController(
    private val coachAuthService: CoachAuthService,
    private val service: TacticalMoveService,
) {

    private fun me(jwt: Jwt?): UUID = coachAuthService.resolveCoach(jwt).id!!

    @GetMapping
    fun list(
        @RequestParam(required = false) moment: String?,
        @RequestParam(required = false) exerciseId: UUID?,
        @RequestParam(required = false) q: String?,
        @RequestParam(required = false) authorId: UUID?,
    ): List<MoveSummaryResponse> = service.list(moment, exerciseId, q, authorId)

    @GetMapping("/{id}")
    fun get(@AuthenticationPrincipal jwt: Jwt?, @PathVariable id: UUID): MoveResponse = service.get(me(jwt), id)

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    fun create(@AuthenticationPrincipal jwt: Jwt?, @RequestBody request: MoveRequest): MoveResponse =
        service.create(me(jwt), request)

    @PutMapping("/{id}")
    fun update(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable id: UUID,
        @RequestBody request: MoveRequest,
    ): MoveResponse = service.update(me(jwt), id, request)

    @PostMapping("/{id}/versions/{versionNo}/restore")
    fun restore(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable id: UUID,
        @PathVariable versionNo: Int,
    ): MoveResponse = service.restore(me(jwt), id, versionNo)

    @PostMapping("/{id}/copy")
    @ResponseStatus(HttpStatus.CREATED)
    fun copy(@AuthenticationPrincipal jwt: Jwt?, @PathVariable id: UUID): MoveResponse = service.copy(me(jwt), id)

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun delete(@AuthenticationPrincipal jwt: Jwt?, @PathVariable id: UUID) = service.delete(me(jwt), id)
}
