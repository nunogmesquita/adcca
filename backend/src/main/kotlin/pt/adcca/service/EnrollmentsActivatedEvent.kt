package pt.adcca.service

import java.util.UUID

/**
 * Published once per request that makes enrollments ACTIVE (direct enrollment, admin changes,
 * waitlist promotion), carrying all of them so they are billed together. Consumed after the
 * enrollment transaction commits to trigger the off-cycle catch-up invoice for athletes who join
 * after the month's payment run.
 */
data class EnrollmentsActivatedEvent(val enrollmentIds: List<UUID>)
