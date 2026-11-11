package pt.adcca.controller

import jakarta.validation.Valid
import java.util.UUID
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.CoachProfileResponse
import pt.adcca.controller.dto.ConfirmUploadRequest
import pt.adcca.controller.dto.DocumentResponse
import pt.adcca.controller.dto.RequestCoachUploadRequest
import pt.adcca.controller.dto.UpdateCoachProfileRequest
import pt.adcca.controller.dto.UploadUrlResponse
import pt.adcca.service.CoachAuthService
import pt.adcca.service.CoachProfileService

/** The signed-in coach's own profile. */
@RestController
@RequestMapping("/api/v1/coach/me")
@PreAuthorize("hasAnyRole('COACH', 'ADMIN')")
class CoachProfileController(
    private val coachAuthService: CoachAuthService,
    private val coachProfileService: CoachProfileService,
) {

    @GetMapping
    fun getProfile(@AuthenticationPrincipal jwt: Jwt?): CoachProfileResponse =
        coachProfileService.get(coachId(jwt))

    @PutMapping
    fun updateProfile(
        @AuthenticationPrincipal jwt: Jwt?,
        @Valid @RequestBody request: UpdateCoachProfileRequest,
    ): CoachProfileResponse = coachProfileService.update(coachId(jwt), request)

    @PostMapping("/documents/upload-url")
    fun requestUploadUrl(
        @AuthenticationPrincipal jwt: Jwt?,
        @Valid @RequestBody request: RequestCoachUploadRequest,
    ): UploadUrlResponse = coachProfileService.requestUpload(coachId(jwt), request)

    @PostMapping("/documents/{id}/confirm")
    fun confirmUpload(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable id: UUID,
        @RequestBody(required = false) request: ConfirmUploadRequest? = null,
    ): DocumentResponse = coachProfileService.confirmUpload(coachId(jwt), id, request?.ccValidity)

    private fun coachId(jwt: Jwt?): UUID = coachAuthService.resolveCoach(jwt).id!!
}
