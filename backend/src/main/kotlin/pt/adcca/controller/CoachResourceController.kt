package pt.adcca.controller

import jakarta.validation.Valid
import java.util.UUID
import org.springframework.http.HttpStatus
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.security.core.context.SecurityContextHolder
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.web.bind.annotation.DeleteMapping
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.CoachResourceRequest
import pt.adcca.controller.dto.CoachResourceResponse
import pt.adcca.controller.dto.DocumentResponse
import pt.adcca.controller.dto.RequestCoachResourceUploadRequest
import pt.adcca.controller.dto.UploadUrlResponse
import pt.adcca.service.CoachAuthService
import pt.adcca.service.CoachResourceService
import pt.adcca.service.CoachResourceViewer

/** Documentação, the manuals, studies and videos shared and maintained by every coach. */
@RestController
@RequestMapping("/api/v1/coach/resources")
@PreAuthorize("hasAnyRole('COACH', 'ADMIN')")
class CoachResourceController(
    private val coachAuthService: CoachAuthService,
    private val service: CoachResourceService,
) {

    private fun me(jwt: Jwt?): UUID = coachAuthService.resolveCoach(jwt).id!!

    private fun viewer(jwt: Jwt?) = CoachResourceViewer(
        coachId = coachAuthService.findCoach(jwt)?.id,
        isAdmin = SecurityContextHolder.getContext().authentication?.authorities
            ?.any { it.authority == "ROLE_ADMIN" } == true,
    )

    @GetMapping
    fun list(@AuthenticationPrincipal jwt: Jwt?): List<CoachResourceResponse> = service.list(viewer(jwt))

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    fun create(
        @AuthenticationPrincipal jwt: Jwt?,
        @Valid @RequestBody request: CoachResourceRequest,
    ): CoachResourceResponse = service.create(me(jwt), request)

    @PutMapping("/{id}")
    fun update(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable id: UUID,
        @Valid @RequestBody request: CoachResourceRequest,
    ): CoachResourceResponse = service.update(viewer(jwt), id, request)

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun delete(@AuthenticationPrincipal jwt: Jwt?, @PathVariable id: UUID) = service.delete(viewer(jwt), id)

    @PostMapping("/files/upload-url")
    fun fileUploadUrl(
        @AuthenticationPrincipal jwt: Jwt?,
        @Valid @RequestBody request: RequestCoachResourceUploadRequest,
    ): UploadUrlResponse = service.requestUpload(me(jwt), request)

    @PostMapping("/files/{documentId}/confirm")
    fun confirmFile(@AuthenticationPrincipal jwt: Jwt?, @PathVariable documentId: UUID): DocumentResponse =
        service.confirmUpload(me(jwt), documentId)
}
