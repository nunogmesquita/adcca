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
        @RequestParam(required = false) part: String?,
        @RequestParam(required = false) players: Int?,
        @RequestParam(required = false) authorId: UUID?,
        @RequestParam(required = false) q: String?,
        @RequestParam(required = false) moment: String?,
        @RequestParam(required = false) principle: String?,
        @RequestParam(required = false) sport: String?,
    ): List<ExerciseSummaryResponse> = service.list(part, players, authorId, q, moment, principle, sport)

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

    @PostMapping("/{id}/versions/{versionNo}/restore")
    fun restore(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable id: UUID,
        @PathVariable versionNo: Int,
    ): ExerciseResponse = service.restore(me(jwt), id, versionNo)

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun delete(@AuthenticationPrincipal jwt: Jwt?, @PathVariable id: UUID) = service.delete(me(jwt), id)

    @PostMapping("/diagrams/upload-url")
    fun diagramUploadUrl(
        @AuthenticationPrincipal jwt: Jwt?,
        @Valid @RequestBody request: RequestDiagramUploadRequest,
    ): UploadUrlResponse = service.requestDiagramUpload(me(jwt), request)

    @PostMapping("/diagrams/{documentId}/confirm")
    fun confirmDiagram(@AuthenticationPrincipal jwt: Jwt?, @PathVariable documentId: UUID): DocumentResponse =
        service.confirmDiagram(me(jwt), documentId)
}
