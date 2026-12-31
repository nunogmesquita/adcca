package pt.adcca.service.athleteactivities

import java.time.LocalDate
import java.util.UUID
import org.springframework.stereotype.Component
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Activity
import pt.adcca.model.Athlete
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.repository.ActivityRepository
import pt.adcca.service.ActivityEligibility
import pt.adcca.service.BillingCalendar

/**
 * What adding [target] to an athlete, or changing an enrolment to it, does to their enrolments. The
 * preview the admin confirms and the change itself both follow it, so they cannot disagree.
 */
class ActivityChangePlan(
    val athlete: Athlete,
    val target: Activity,
    /** [target] is full: the athlete waits for a place in it. */
    val waitlisted: Boolean,
    /** The enrolment the admin changes; null when adding one. */
    val current: Enrollment? = null,
    /** The enrolment that is for [target] from now on; null when adding one or when waiting. */
    val moved: Enrollment? = null,
    /** Stay as they are until [target] has a place, and end then. */
    val kept: List<Enrollment> = emptyList(),
    /** End now. */
    val ended: List<Enrollment> = emptyList(),
) {
    /** The athlete had a place and changes it for one in [target], billed on as before. */
    val keepsPlace: Boolean = moved?.status == EnrollmentStatus.ACTIVE

    /**
     * From when the place in [target] is billed, never before it starts: a place the athlete already had
     * keeps its date, a new one counts from [today].
     */
    fun startDate(today: LocalDate): LocalDate {
        val since = if (keepsPlace) minOf(moved!!.effectiveStartDate, today) else today
        return BillingCalendar.effectiveStartDate(target.startDate, since)
    }

    /** The enrolment in [target], as a new one in [submission]. A fee the club fixed for the old one stays. */
    fun newEnrollment(submission: EnrollmentSubmission, today: LocalDate): Enrollment {
        val old = moved ?: current
        return Enrollment(
            submission = submission,
            athlete = athlete,
            activity = target,
            effectiveStartDate = startDate(today),
            status = if (waitlisted) EnrollmentStatus.WAITLISTED else EnrollmentStatus.ACTIVE,
            feeOverrideAmount = old?.feeOverrideAmount,
            feeOverrideNote = old?.feeOverrideNote,
            joinMonthFeePercentage = moved?.joinMonthFeePercentage,
        )
    }
}

/** Works out what a change does, refusing the ones that cannot be made. */
@Component
class ActivityChangePlanner(
    private val activityRepository: ActivityRepository,
    private val liveActivities: LiveActivities,
) {

    /**
     * The plan for the athlete to join [activityId], or to change [enrollmentId] to it. [placeIn] says
     * whether the activity has a place (ACTIVE) or a waiting list (WAITLISTED), and refuses one with neither.
     */
    fun plan(
        athleteId: UUID,
        activityId: UUID,
        enrollmentId: UUID?,
        placeIn: (Activity) -> EnrollmentStatus,
    ): ActivityChangePlan {
        val athlete = liveActivities.requireNotArchived(athleteId)
        val live = liveActivities.of(athleteId)
        val current = enrollmentId?.let { live.requireById(it) }
        val target = activityRepository.findByIdWithLevel(activityId)
            ?: throw NotFoundException(Messages.ACTIVITY_NOT_FOUND.format(activityId))
        val seasons = current?.let { listOf(it.activity.season) } ?: liveActivities.seasons()
        if (target.season !in seasons) {
            throw BadRequestException(
                Messages.ACTIVITY_OF_OTHER_SEASON.format(target.sport, target.level, target.season),
            )
        }
        requireMayJoin(athlete, target, live)
        return planActivityChange(athlete, target, current, live, placeIn(target) == EnrollmentStatus.WAITLISTED)
    }
}

/**
 * The plan for [athlete], enrolled in [live], to join [target], or to change [current] to it.
 *
 * With a place in [target], the enrolment simply becomes one in it. When [target] is full, a place the
 * athlete has is kept until there is one there, as when a parent swaps; one they were only waiting for
 * is given up. Changing an enrolment that waits to replace another gives the new activity straight to
 * the one it would replace, and any place [current] itself was waiting to be swapped for is given up.
 */
internal fun planActivityChange(
    athlete: Athlete,
    target: Activity,
    current: Enrollment?,
    live: List<Enrollment>,
    waitlisted: Boolean,
): ActivityChangePlan {
    if (current == null) return ActivityChangePlan(athlete, target, waitlisted)
    val awaited = live.filter { it.id == current.replacedByEnrollmentId }
    val replaced = live.filter { it.replacedByEnrollmentId == current.id }
    val hasPlace = current.status == EnrollmentStatus.ACTIVE
    if (waitlisted) {
        return ActivityChangePlan(
            athlete,
            target,
            waitlisted = true,
            current,
            kept = if (hasPlace) listOf(current) else replaced,
            ended = if (hasPlace) awaited else awaited + current,
        )
    }
    val moved = if (hasPlace) current else replaced.firstOrNull { it.status == EnrollmentStatus.ACTIVE } ?: current
    return ActivityChangePlan(
        athlete,
        target,
        waitlisted = false,
        current,
        moved = moved,
        ended = (awaited + replaced + current).filter { it.id != moved.id },
    )
}

/** Refuses [target] for an athlete already in it or waiting for it, or not of its age. */
internal fun requireMayJoin(athlete: Athlete, target: Activity, live: List<Enrollment>) {
    val same = live.firstOrNull {
        it.activity.season == target.season && it.activity.sport == target.sport && it.activity.level == target.level
    }
    if (same != null) {
        val message = if (same.status == EnrollmentStatus.ACTIVE) {
            Messages.ENROLLMENT_ACTIVITY_ALREADY_ENROLLED
        } else {
            Messages.ENROLLMENT_ACTIVITY_ALREADY_WAITING
        }
        throw BadRequestException(message.format(target.sport, target.level))
    }
    ActivityEligibility.requireEligibleOrPlayingUp(athlete, target)
}
