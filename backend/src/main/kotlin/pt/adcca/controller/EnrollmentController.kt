package pt.adcca.controller

import jakarta.validation.Valid
import java.util.UUID
import org.springframework.http.HttpStatus
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestHeader
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import pt.adcca.config.OtpProperties
import pt.adcca.controller.dto.ActiveSportResponse
import pt.adcca.controller.dto.AddActivityRequest
import pt.adcca.controller.dto.AthleteMatchRequest
import pt.adcca.controller.dto.AthleteMatchResponse
import pt.adcca.controller.dto.AthleteRenewalResponse
import pt.adcca.controller.dto.AthleteSearchResult
import pt.adcca.controller.dto.CreateEnrollmentRequest
import pt.adcca.controller.dto.EnrollmentSubmissionResponse
import pt.adcca.controller.dto.ChangePreviewRequest
import pt.adcca.controller.dto.ChangePreviewResponse
import pt.adcca.controller.dto.OtpConfirmRequest
import pt.adcca.controller.dto.OtpRequestRequest
import pt.adcca.controller.dto.OtpTokenResponse
import pt.adcca.controller.dto.ParentCancelEnrollmentRequest
import pt.adcca.controller.dto.RenewEnrollmentRequest
import pt.adcca.service.EnrollmentService
import pt.adcca.service.OtpService
import pt.adcca.service.ParentEnrollmentGuard
import pt.adcca.service.ParentVerificationTokenService
import pt.adcca.service.identity.EnrollmentMatchService

@RestController
@RequestMapping("/api/v1/enrollments")
class EnrollmentController(
    private val enrollmentService: EnrollmentService,
    private val enrollmentMatchService: EnrollmentMatchService,
    private val otpService: OtpService,
    private val parentEnrollmentGuard: ParentEnrollmentGuard,
    private val otpProperties: OtpProperties,
    private val changePreviewService: pt.adcca.service.ChangePreviewService,
) {

    @PostMapping("/athletes/match")
    fun matchAthlete(
        @Valid @RequestBody request: AthleteMatchRequest,
    ): AthleteMatchResponse {
        return enrollmentMatchService.check(request)
    }

    // --- Email OTP verification (gates parent self-service) ---

    /**
     * Requests a verification code for an email. Always returns 204 regardless of whether the email
     * is known, to avoid revealing which emails are registered.
     */
    @PostMapping("/verify/request")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun requestVerificationCode(@Valid @RequestBody request: OtpRequestRequest) {
        otpService.requestCode(request.email)
    }

    /** Confirms a code and returns a short-lived verification token for gated actions. */
    @PostMapping("/verify/confirm")
    fun confirmVerificationCode(@Valid @RequestBody request: OtpConfirmRequest): OtpTokenResponse {
        val token = otpService.confirmCode(request.email, request.code)
        return OtpTokenResponse(token = token, expiresInMinutes = otpProperties.tokenTtlMinutes)
    }

    /**
     * Lists the verified parent's own athletes (replaces public search for gated flows), archived ones
     * included and flagged: renewing one brings it back.
     */
    @GetMapping("/my-athletes")
    fun myAthletes(
        @RequestHeader(ParentVerificationTokenService.HEADER, required = false) token: String?,
    ): List<AthleteSearchResult> {
        return parentEnrollmentGuard.listOwnedAthletes(token).map {
            AthleteSearchResult(
                id = it.id.toString(),
                name = it.name,
                birthDate = it.birthDate,
                gender = it.gender,
                archived = it.deletedAt != null,
                isEducatorChild = it.isEducatorChild,
            )
        }
    }

    /** Parent-initiated cancellation of one of their own enrollments (gated + ownership-checked). */
    @PostMapping("/parent-cancel")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun parentCancel(
        @RequestHeader(ParentVerificationTokenService.HEADER, required = false) token: String?,
        @Valid @RequestBody request: ParentCancelEnrollmentRequest,
    ) {
        val enrollmentId = UUID.fromString(request.enrollmentId)
        val email = parentEnrollmentGuard.requireEnrollmentOwnership(token, enrollmentId)
        enrollmentService.parentCancel(enrollmentId, email)
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    fun createEnrollment(
        @RequestHeader(ParentVerificationTokenService.HEADER, required = false) token: String?,
        @RequestHeader(IDEMPOTENCY_HEADER, required = false) idempotencyKey: String?,
        @Valid @RequestBody request: CreateEnrollmentRequest,
    ): EnrollmentSubmissionResponse {
        val verifiedEmail = parentEnrollmentGuard.requireVerifiedFormEmail(token, request.parent.email)
        return enrollmentService.createEnrollment(request, verifiedEmail, idempotencyKey)
    }

    @PostMapping("/renew")
    @ResponseStatus(HttpStatus.CREATED)
    fun renewEnrollment(
        @RequestHeader(ParentVerificationTokenService.HEADER, required = false) token: String?,
        @Valid @RequestBody request: RenewEnrollmentRequest,
    ): EnrollmentSubmissionResponse {
        val verifiedEmail = parentEnrollmentGuard.requireAthleteOwnership(token, request.athleteId)
        return enrollmentService.renewEnrollment(request, verifiedEmail)
    }

    @PostMapping("/add-activity")
    @ResponseStatus(HttpStatus.CREATED)
    fun addActivity(
        @RequestHeader(ParentVerificationTokenService.HEADER, required = false) token: String?,
        @Valid @RequestBody request: AddActivityRequest,
    ): EnrollmentSubmissionResponse {
        parentEnrollmentGuard.requireAthleteOwnership(token, request.athleteId)
        return enrollmentService.addActivities(request)
    }

    /** What adding and removing activities would cost, before confirming (gated + ownership-checked). */
    @PostMapping("/athletes/{id}/change-preview")
    fun changePreview(
        @RequestHeader(ParentVerificationTokenService.HEADER, required = false) token: String?,
        @PathVariable id: UUID,
        @Valid @RequestBody request: ChangePreviewRequest,
    ): ChangePreviewResponse {
        parentEnrollmentGuard.requireAthleteOwnership(token, id)
        return changePreviewService.preview(id, request.selections, request.removals)
    }

    /** Prefill data for renewing one of the verified parent's own athletes (gated + ownership-checked). */
    @GetMapping("/athletes/{id}/renewal")
    fun getAthleteRenewalData(
        @RequestHeader(ParentVerificationTokenService.HEADER, required = false) token: String?,
        @PathVariable id: UUID,
    ): AthleteRenewalResponse {
        parentEnrollmentGuard.requireAthleteOwnership(token, id)
        return enrollmentService.getAthleteRenewalData(id)
    }

    /** Active-season sports of one of the verified parent's own athletes (gated + ownership-checked). */
    @GetMapping("/athletes/{id}/active-sports")
    fun getAthleteActiveSports(
        @RequestHeader(ParentVerificationTokenService.HEADER, required = false) token: String?,
        @PathVariable id: UUID,
    ): List<ActiveSportResponse> {
        parentEnrollmentGuard.requireAthleteOwnership(token, id)
        return enrollmentService.getAthleteActiveSports(id)
    }

    companion object {
        /** One key per filled-in form; a resend with the same key gets the first result back. */
        const val IDEMPOTENCY_HEADER = "Idempotency-Key"
    }
}
