package pt.adcca.service

import java.util.UUID

/**
 * The fee suspensions in force on one day, loaded in a single query, so a list of enrollments can
 * be checked in memory instead of with three queries per row.
 */
class ActiveSuspensions(
    private val parentIds: Set<UUID>,
    private val athleteIds: Set<UUID>,
    private val enrollmentIds: Set<UUID>,
) {
    /** Whether the parent or the athlete is suspended (a parent suspension covers their children). */
    fun coversAthlete(athleteId: UUID, parentId: UUID): Boolean = athleteId in athleteIds || parentId in parentIds

    /** Whether the enrollment itself, its athlete or the athlete's parent is suspended. */
    fun coversEnrollment(enrollmentId: UUID, athleteId: UUID, parentId: UUID): Boolean =
        enrollmentId in enrollmentIds || coversAthlete(athleteId, parentId)
}
