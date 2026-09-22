package pt.adcca.repository

import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentStatus
import java.util.UUID

interface EnrollmentRepository : JpaRepository<Enrollment, UUID> {
    fun findByAthleteId(athleteId: UUID): List<Enrollment>
    fun findByActivityId(activityId: UUID): List<Enrollment>
    fun findBySubmissionId(submissionId: UUID): List<Enrollment>

    /** Count confirmed (ACTIVE) enrollments for an activity — used for capacity checks. */
    fun countByActivityIdAndStatus(activityId: UUID, status: EnrollmentStatus): Long

    /** Waitlisted enrollments for an activity, oldest first — used for FIFO promotion. */
    fun findByActivityIdAndStatusOrderByCreatedAtAsc(
        activityId: UUID,
        status: EnrollmentStatus,
    ): List<Enrollment>

    @Query(
        """
        SELECT e FROM Enrollment e
        JOIN FETCH e.activity act
        WHERE e.athlete.id = :athleteId AND act.season = :season
        AND e.status = pt.adcca.model.EnrollmentStatus.ACTIVE
        """,
    )
    fun findActiveByAthleteIdAndSeason(athleteId: UUID, season: String): List<Enrollment>

    /**
     * ACTIVE or WAITLISTED enrollments for an athlete in a season. Used by the archive predicate
     * and the add-screen enrolled list — a waitlisted athlete still counts as "enrolled".
     */
    @Query(
        """
        SELECT e FROM Enrollment e
        JOIN FETCH e.activity act
        WHERE e.athlete.id = :athleteId AND act.season = :season
        AND e.status IN (
            pt.adcca.model.EnrollmentStatus.ACTIVE,
            pt.adcca.model.EnrollmentStatus.WAITLISTED
        )
        """,
    )
    fun findActiveOrWaitlistedByAthleteIdAndSeason(athleteId: UUID, season: String): List<Enrollment>

    @Query(
        """
        SELECT e FROM Enrollment e
        JOIN FETCH e.athlete a
        JOIN FETCH a.parent
        JOIN e.activity act
        WHERE act.sport = :sport AND act.season = :season
        AND e.status = pt.adcca.model.EnrollmentStatus.ACTIVE
        """,
    )
    fun findActiveBySeasonAndSport(season: String, sport: String): List<Enrollment>

    @Query(
        """
        SELECT e FROM Enrollment e
        JOIN FETCH e.athlete a
        JOIN FETCH a.parent
        JOIN e.activity act
        WHERE act.sport = :sport AND act.level = :level AND act.season = :season
        AND e.status = pt.adcca.model.EnrollmentStatus.ACTIVE
        """,
    )
    fun findActiveBySeasonAndSportAndLevel(season: String, sport: String, level: String): List<Enrollment>

    /**
     * Count a parent's ACTIVE enrollments in a season, excluding one enrollment. Used to decide
     * whether the season calendar can be revoked (only when the parent has no other active seat in
     * that same season). Scoped by season so a different-season enrollment does not keep access.
     */
    @Query(
        """
        SELECT COUNT(e) FROM Enrollment e
        WHERE e.submission.parent.id = :parentId
          AND e.activity.season = :season
          AND e.status = pt.adcca.model.EnrollmentStatus.ACTIVE
          AND e.id <> :excludeEnrollmentId
        """,
    )
    fun countOtherActiveForParentInSeason(
        parentId: UUID,
        season: String,
        excludeEnrollmentId: UUID,
    ): Long
}
