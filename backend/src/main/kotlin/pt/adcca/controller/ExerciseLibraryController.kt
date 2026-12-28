package pt.adcca.controller

import jakarta.validation.Valid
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
import pt.adcca.controller.dto.DocumentResponse
import pt.adcca.controller.dto.ExerciseIdsRequest
import pt.adcca.controller.dto.ExerciseRequest
import pt.adcca.controller.dto.ExerciseResponse
import pt.adcca.controller.dto.ExerciseSummaryResponse
import pt.adcca.controller.dto.RequestDiagramUploadRequest
import pt.adcca.controller.dto.UploadUrlResponse
import pt.adcca.service.CoachAuthService
import pt.adcca.service.ExerciseLibraryService

/** The club-wide exercise library, open to every coach. */
@RestController
@RequestMapping("/api/v1/coach/exercises")
@PreAuthorize("hasAnyRole('COACH', 'ADMIN')")
class ExerciseLibraryController(
    private val coachAuthService: CoachAuthService,
    private val service: ExerciseLibraryService,
) {

    private fun me(jwt: Jwt?): UUID = coachAuthService.resolveCoach(jwt).id!!

    @GetMapping
    fun list(
        @AuthenticationPrincipal jwt: Jwt?,
        @RequestParam(required = false) players: Int?,
        @RequestParam(required = false) authorId: UUID?,
        @RequestParam(required = false) q: String?,
        @RequestParam(required = false) sport: String?,
        @RequestParam(required = false) goalkeeper: Boolean?,
        @RequestParam(defaultValue = "false") favourite: Boolean,
    ): List<ExerciseSummaryResponse> =
        service.list(players, authorId, q, sport, goalkeeper, coachAuthService.findCoach(jwt)?.id, favourite)

    @GetMapping("/{id}")
    fun get(@PathVariable id: UUID): ExerciseResponse = service.get(id)

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    fun create(@AuthenticationPrincipal jwt: Jwt?, @RequestBody request: ExerciseRequest): ExerciseResponse =
        service.create(me(jwt), request)

    @PutMapping("/{id}")
    fun update(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable id: UUID,
        @RequestBody request: ExerciseRequest,
    ): ExerciseResponse = service.update(me(jwt), id, request)

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun delete(@PathVariable id: UUID) = service.delete(listOf(id))

    @PutMapping("/{id}/favourite")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun star(@AuthenticationPrincipal jwt: Jwt?, @PathVariable id: UUID) = service.setFavourite(me(jwt), id, true)

    @DeleteMapping("/{id}/favourite")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun unstar(@AuthenticationPrincipal jwt: Jwt?, @PathVariable id: UUID) = service.setFavourite(me(jwt), id, false)

    /** Several exercises at once; one deleted meanwhile is not a problem. */
    @PostMapping("/delete")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun deleteAll(@Valid @RequestBody request: ExerciseIdsRequest) = service.delete(request.ids)

    /** Everything about several exercises, in the order asked for, to export them. */
    @PostMapping("/details")
    fun details(@Valid @RequestBody request: ExerciseIdsRequest): List<ExerciseResponse> =
        service.details(request.ids)

    @PostMapping("/diagrams/upload-url")
    fun diagramUploadUrl(
        @AuthenticationPrincipal jwt: Jwt?,
        @Valid @RequestBody request: RequestDiagramUploadRequest,
    ): UploadUrlResponse = service.requestDiagramUpload(me(jwt), request)

    @PostMapping("/diagrams/{documentId}/confirm")
    fun confirmDiagram(@AuthenticationPrincipal jwt: Jwt?, @PathVariable documentId: UUID): DocumentResponse =
        service.confirmDiagram(me(jwt), documentId)
}
