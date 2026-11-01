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
    const val PARENT_HEIGHTS_WORDING = "2026-11"
    const val GUARDIAN_FORM = "guardian-form"

    /** Stamps [submission] with a new answer; no answer records nothing. */
    fun record(submission: EnrollmentSubmission, granted: Boolean?, by: String) {
        submission.consentPhysical = granted
        submission.consentPhysicalAt = granted?.let { Instant.now() }
        submission.consentPhysicalBy = granted?.let { by }
        submission.consentPhysicalWording = granted?.let { WORDING }
    }

    /** The same for the parents' heights. */
    fun recordParentHeights(submission: EnrollmentSubmission, granted: Boolean?, by: String) {
        submission.consentParentHeights = granted
        submission.consentParentHeightsAt = granted?.let { Instant.now() }
        submission.consentParentHeightsBy = granted?.let { by }
        submission.consentParentHeightsWording = granted?.let { PARENT_HEIGHTS_WORDING }
    }

    /** A new submission carries the earlier answer as it was given. */
    fun carry(from: EnrollmentSubmission?, to: EnrollmentSubmission) {
        to.consentPhysical = from?.consentPhysical
        to.consentPhysicalAt = from?.consentPhysicalAt
        to.consentPhysicalBy = from?.consentPhysicalBy
        to.consentPhysicalWording = from?.consentPhysicalWording
        to.consentParentHeights = from?.consentParentHeights
        to.consentParentHeightsAt = from?.consentParentHeightsAt
        to.consentParentHeightsBy = from?.consentParentHeightsBy
        to.consentParentHeightsWording = from?.consentParentHeightsWording
    }

    fun granted(submissions: Collection<EnrollmentSubmission>): Boolean =
        latest(submissions)?.consentPhysical == true

    fun parentHeightsGranted(submissions: Collection<EnrollmentSubmission>): Boolean =
        latest(submissions)?.consentParentHeights == true

    private fun latest(submissions: Collection<EnrollmentSubmission>) =
        submissions.maxByOrNull { it.createdAt ?: Instant.EPOCH }
}
