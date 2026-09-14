package pt.adcca.service

import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.model.Activity
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentStatus
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.EnrollmentRepository
import java.util.UUID

/**
 * Promotes waitlisted athletes to confirmed enrollments when spots free up in an activity —
 * either because a confirmed enrollment was cancelled or because an admin raised the activity's
 * maximum. Promotion is FIFO (oldest waitlisted first) and fills every currently free spot.
 *
 * Kept separate from the enrollment services so it can be reused by both the cancellation flow
 * (AdminEnrollmentService) and the capacity-increase flow (ActivityService) without a circular
 * dependency.
 */
@Service
class WaitlistPromotionService(
    private val enrollmentRepository: EnrollmentRepository,
    private val activityRepository: ActivityRepository,
    private val teamService: TeamService,
    private val emailService: EmailService,
    private val capacityHelper: CapacityHelper,
) {

    /**
     * Promotes as many oldest-waitlisted enrollments as currently fit the activity's free spots.
     *
     * Never demotes: if the activity is over capacity (e.g. after lowering the max), free spots is
     * zero and nothing happens. Each promoted enrollment is flipped to ACTIVE, gets the athlete
     * assigned to the default team, and triggers a waitlist-opening email to the parent.
     *
     * @return the number of enrollments promoted
     */
    @Transactional
    fun promoteForActivity(activityId: UUID): Int {
        val activity = activityRepository.findById(activityId).orElse(null) ?: return 0

        val confirmed = enrollmentRepository.countByActivityIdAndStatus(activityId, EnrollmentStatus.ACTIVE)
        val free = capacityHelper.freeSpots(confirmed, activity.maxAthletes)
        if (free <= 0) return 0

        val toPromote = enrollmentRepository
            .findByActivityIdAndStatusOrderByCreatedAtAsc(activityId, EnrollmentStatus.WAITLISTED)
            .take(free)
        toPromote.forEach { promote(it, activity) }
        return toPromote.size
    }

    private fun promote(enrollment: Enrollment, activity: Activity) {
        enrollment.status = EnrollmentStatus.ACTIVE
        enrollmentRepository.save(enrollment)

        val athlete = enrollment.athlete
        teamService.assignAthleteToDefaultTeam(activityId = activity.id!!, athleteId = athlete.id!!)

        emailService.sendWaitlistOpening(
            parent = enrollment.submission.parent,
            athleteName = athlete.name,
            activity = "${activity.sport} - ${activity.level}",
            season = activity.season,
        )
    }
}
