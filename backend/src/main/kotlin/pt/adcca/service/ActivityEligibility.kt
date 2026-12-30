package pt.adcca.service

import pt.adcca.model.Activity
import pt.adcca.model.Athlete

/**
 * Who an activity is open to. An athlete is eligible when their birth year or their school year is
 * listed by the activity. An athlete younger than every birth year the activity lists is playing
 * up: not eligible, but something an admin may still allow (levels have no order, so age is the
 * only measure of "up").
 */
object ActivityEligibility {

    fun isEligible(athlete: Athlete, activity: Activity): Boolean =
        athlete.birthDate.year in activity.birthYears ||
            (athlete.schoolYear != null && athlete.schoolYear in activity.schoolYears)

    fun isPlayingUp(athlete: Athlete, activity: Activity): Boolean =
        activity.birthYears.isNotEmpty() && activity.birthYears.max() < athlete.birthDate.year

    /** Born before every birth year the activity lists: playing up is fine, playing down is not. */
    fun isTooOld(athlete: Athlete, activity: Activity): Boolean =
        activity.birthYears.isNotEmpty() && athlete.birthDate.year < activity.birthYears.min()

    /** Whether a team of [activity] takes the athlete, enrolled in its sport. */
    fun mayPlayFor(athlete: Athlete, activity: Activity): Boolean =
        !isTooOld(athlete, activity) && (isEligible(athlete, activity) || isPlayingUp(athlete, activity))

    /** Whether the athlete would be playing up in [activity]: open to them only because they are younger. */
    fun playsUp(athlete: Athlete, activity: Activity): Boolean =
        !isEligible(athlete, activity) && isPlayingUp(athlete, activity)

    /** Parents may enrol eligible athletes only. */
    fun requireEligible(athlete: Athlete, activity: Activity) {
        if (!isEligible(athlete, activity)) throw notEligible(activity)
    }

    /** Admins may also place an athlete one level up. */
    fun requireEligibleOrPlayingUp(athlete: Athlete, activity: Activity) {
        if (!isEligible(athlete, activity) && !isPlayingUp(athlete, activity)) throw notEligible(activity)
    }

    private fun notEligible(activity: Activity) =
        pt.adcca.error.BadRequestException(
            pt.adcca.error.Messages.ATHLETE_NOT_ELIGIBLE.format("${activity.sport} ${activity.level}"),
        )
}
