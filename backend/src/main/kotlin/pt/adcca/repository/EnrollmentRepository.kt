package pt.adcca.repository

import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentStatus

interface EnrollmentRepository : JpaRepository<Enrollment, UUID> {

    /** ACTIVE or WAITLISTED enrollments of [season], with athlete and activity. */
    @Query(
        """
        SELECT e FROM Enrollment e JOIN FETCH e.activity act JOIN FETCH e.athlete
        WHERE act.season = :season
          AND e.status IN (pt.adcca.model.EnrollmentStatus.ACTIVE, pt.adcca.model.EnrollmentStatus.WAITLISTED)
        """,
    )
    fun findLiveBySeason(season: String): List<Enrollment>

    /** Whether any of [athleteIds] is enrolled in [season], or waiting for a place in it. */
    @Query(
        """
        SELECT COUNT(e) > 0 FROM Enrollment e
        WHERE e.athlete.id IN :athleteIds AND e.activity.season = :season
          AND e.status IN (pt.adcca.model.EnrollmentStatus.ACTIVE, pt.adcca.model.EnrollmentStatus.WAITLISTED)
        """,
    )
    fun existsLiveInSeason(athleteIds: Collection<UUID>, season: String): Boolean

    /** Locks the enrollment row so two settlements of the same cancelled enrollment serialize. */
    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT e FROM Enrollment e WHERE e.id = :id")
    fun findByIdForUpdate(id: UUID): Enrollment?

    fun findByAthleteId(athleteId: UUID): List<Enrollment>

    fun findByReplacedByEnrollmentId(enrollmentId: UUID): List<Enrollment>
    fun findByAthleteIdIn(athleteIds: Collection<UUID>): List<Enrollment>
    fun findByActivityId(activityId: UUID): List<Enrollment>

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

    /** Waitlisted enrollments of live athletes in [season], oldest first, so the order is the queue. */
    @Query(
        """
        SELECT e FROM Enrollment e
        JOIN FETCH e.athlete a
        JOIN FETCH e.activity act
        WHERE act.season = :season AND a.deletedAt IS NULL
        AND e.status = pt.adcca.model.EnrollmentStatus.WAITLISTED
        ORDER BY e.createdAt ASC
        """,
    )
    fun findWaitlistedBySeason(season: String): List<Enrollment>

    /**
     * Active enrollments of [season] in an activity that has teams, whose athlete is in none of
     * them: they wait for the admin to choose a team. Oldest first.
     */
    @Query(
        """
        SELECT e FROM Enrollment e
        JOIN FETCH e.athlete a
        JOIN FETCH e.activity act
        WHERE act.season = :season AND a.deletedAt IS NULL
        AND e.status = pt.adcca.model.EnrollmentStatus.ACTIVE
        AND EXISTS (SELECT t.id FROM Team t WHERE t.activity = act)
        AND NOT EXISTS (SELECT ta.id FROM TeamAthlete ta WHERE ta.team.activity = act AND ta.athlete = a)
        ORDER BY e.createdAt ASC
        """,
    )
    fun findUnplacedBySeason(season: String): List<Enrollment>

    /** Cancelled enrollments of [season] whose issued invoices nobody has settled yet, newest first. */
    @Query(
        """
        SELECT e FROM Enrollment e
        JOIN FETCH e.athlete a
        JOIN FETCH e.activity act
        WHERE act.season = :season
        AND e.status = pt.adcca.model.EnrollmentStatus.CANCELLED
        AND e.cancelledAt IS NOT NULL AND e.billingSettledAt IS NULL
        ORDER BY e.cancelledAt DESC
        """,
    )
    fun findCancelledAwaitingSettlement(season: String): List<Enrollment>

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

    /** Athletes, among [athleteIds], with an ACTIVE enrollment in any activity of [sport] in [season]. */
    @Query(
        """
        SELECT DISTINCT e.athlete.id FROM Enrollment e
        WHERE e.athlete.id IN :athleteIds AND e.activity.season = :season AND e.activity.sport = :sport
        AND e.status = pt.adcca.model.EnrollmentStatus.ACTIVE
        """,
    )
    fun findActiveAthleteIdsBySeasonAndSport(athleteIds: Collection<UUID>, season: String, sport: String): List<UUID>

    /** Who is enrolled, with [status], in each of [activityIds]: ids only, no entities loaded. */
    @Query(
        """
        SELECT new pt.adcca.repository.RosterKey(e.activity.id, e.id, a.id, a.parent.id) FROM Enrollment e
        JOIN e.athlete a
        WHERE e.activity.id IN :activityIds AND e.status = :status
        """,
    )
    fun findRosterKeys(activityIds: Collection<UUID>, status: EnrollmentStatus): List<RosterKey>
}

data class RosterKey(val activityId: UUID, val enrollmentId: UUID, val athleteId: UUID, val parentId: UUID)
