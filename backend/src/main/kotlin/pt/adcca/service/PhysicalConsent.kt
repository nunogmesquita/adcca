package pt.adcca.service

import java.time.Instant
import pt.adcca.model.EnrollmentSubmission

/**
 * Whether the club may record an athlete's physical tests, effort, wellness and injury detail. The
 * answer is on the athlete's latest enrollment: a missing or unticked declaration means no.
 */
object PhysicalConsent {

    /** Bump when the declaration's text changes, so each answer stays tied to what was read. */
    const val WORDING = "2026-10"
    const val GUARDIAN_FORM = "guardian-form"

    /** Stamps [submission] with a new answer; no answer records nothing. */
    fun record(submission: EnrollmentSubmission, granted: Boolean?, by: String) {
        submission.consentPhysical = granted
        submission.consentPhysicalAt = granted?.let { Instant.now() }
        submission.consentPhysicalBy = granted?.let { by }
        submission.consentPhysicalWording = granted?.let { WORDING }
    }

    /** A new submission carries the earlier answer as it was given. */
    fun carry(from: EnrollmentSubmission?, to: EnrollmentSubmission) {
        to.consentPhysical = from?.consentPhysical
        to.consentPhysicalAt = from?.consentPhysicalAt
        to.consentPhysicalBy = from?.consentPhysicalBy
        to.consentPhysicalWording = from?.consentPhysicalWording
    }

    fun granted(submissions: Collection<EnrollmentSubmission>): Boolean =
        submissions.maxByOrNull { it.createdAt ?: Instant.EPOCH }?.consentPhysical == true
}
