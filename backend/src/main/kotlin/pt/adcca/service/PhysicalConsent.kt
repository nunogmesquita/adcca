package pt.adcca.service

import pt.adcca.model.EnrollmentSubmission

/**
 * Whether the club may record an athlete's physical tests and training-load report. The answer is on
 * the athlete's latest enrollment: a missing or unticked declaration means no.
 */
object PhysicalConsent {

    fun granted(submissions: Collection<EnrollmentSubmission>): Boolean =
        submissions.maxByOrNull { it.createdAt ?: java.time.Instant.EPOCH }?.consentPhysical == true
}
