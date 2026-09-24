package pt.adcca.service

import java.util.UUID

/**
 * Published when an enrollment becomes ACTIVE — at direct enrollment creation and at waitlist
 * promotion. Consumed after the enrollment transaction commits to trigger the off-cycle catch-up
 * invoice for athletes who join after the month's payment run.
 */
data class EnrollmentActivatedEvent(val enrollmentId: UUID)
