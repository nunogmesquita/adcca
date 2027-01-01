package pt.adcca.controller.dto

import jakarta.validation.constraints.Email
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Size
import pt.adcca.error.Messages

/** Request to send a verification code to an email. */
data class OtpRequestRequest(
    @field:NotBlank(message = Messages.PARENT_EMAIL_REQUIRED)
    @field:Email(message = Messages.PARENT_EMAIL_INVALID)
    @field:Size(max = 255)
    val email: String,
)

/** Request to confirm a verification code and obtain a verification token. */
data class OtpConfirmRequest(
    @field:NotBlank(message = Messages.PARENT_EMAIL_REQUIRED)
    @field:Email(message = Messages.PARENT_EMAIL_INVALID)
    @field:Size(max = 255)
    val email: String,

    @field:NotBlank(message = Messages.OTP_CODE_REQUIRED)
    @field:Size(max = 20)
    val code: String,
)

/** The verification token returned after a successful code confirmation. */
data class OtpTokenResponse(
    val token: String,
    val expiresInMinutes: Long,
)

/** Request a parent to cancel one of their enrollments (gated by verification token). */
data class ParentCancelEnrollmentRequest(
    @field:NotBlank(message = Messages.ENROLLMENT_ID_REQUIRED)
    @field:Size(max = 36)
    val enrollmentId: String,
)
