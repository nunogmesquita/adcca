package pt.adcca.service

import org.springframework.stereotype.Component
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.model.Activity
import pt.adcca.model.EnrollmentStatus
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.EnrollmentRepository

/**
 * Resolves the [EnrollmentStatus] for a new enrollment based on the target activity's capacity
 * configuration. Shared by [EnrollmentService] and [AdminEnrollmentService] so the row-locking and
 * capacity-check logic lives in a single place.
 */
@Component
class EnrollmentStatusResolver(
    private val activityRepository: ActivityRepository,
    private val enrollmentRepository: EnrollmentRepository,
    private val capacityHelper: CapacityHelper,
) {

    /**
     * Returns ACTIVE when there is room; WAITLISTED when full and the activity has a waiting list;
     * throws [BadRequestException] when full and the waiting list is disabled.
     */
    fun resolve(activity: Activity): EnrollmentStatus {
        // Lock the activity row for this transaction so concurrent enrollments serialize on the
        // capacity check and cannot both pass at the boundary.
        activityRepository.findByIdForUpdate(activity.id!!)
        return forecast(activity)
    }

    /** What [resolve] would answer now, without holding the place: for a preview. */
    fun forecast(activity: Activity): EnrollmentStatus {
        val confirmed = enrollmentRepository.countByActivityIdAndStatus(activity.id!!, EnrollmentStatus.ACTIVE)
        return when (capacityHelper.decide(confirmed, activity.maxAthletes, activity.waitlistEnabled)) {
            CapacityDecision.ALLOW -> EnrollmentStatus.ACTIVE
            CapacityDecision.WAITLIST -> EnrollmentStatus.WAITLISTED
            CapacityDecision.BLOCK -> throw BadRequestException(
                Messages.ACTIVITY_FULL.format(activity.sport, activity.level),
            )
        }
    }
}
