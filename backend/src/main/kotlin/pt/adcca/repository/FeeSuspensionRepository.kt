package pt.adcca.repository

import java.time.LocalDate
import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
import pt.adcca.model.FeeSuspension

interface FeeSuspensionRepository : JpaRepository<FeeSuspension, UUID> {
    fun findByParentId(parentId: UUID): List<FeeSuspension>
    fun findByAthleteId(athleteId: UUID): List<FeeSuspension>
    fun findByEnrollmentId(enrollmentId: UUID): List<FeeSuspension>

    fun deleteByEnrollmentIdIn(enrollmentIds: Collection<UUID>)

    @Query(
        """
        SELECT s FROM FeeSuspension s
        WHERE s.parent.id = :parentId
          AND s.startDate <= :date
          AND (s.endDate IS NULL OR s.endDate >= :date)
        """,
    )
    fun findActiveByParentId(parentId: UUID, date: LocalDate): List<FeeSuspension>

    @Query(
        """
        SELECT s FROM FeeSuspension s
        WHERE s.athlete.id = :athleteId
          AND s.startDate <= :date
          AND (s.endDate IS NULL OR s.endDate >= :date)
        """,
    )
    fun findActiveByAthleteId(athleteId: UUID, date: LocalDate): List<FeeSuspension>

    @Query(
        """
        SELECT s FROM FeeSuspension s
        WHERE s.enrollment.id = :enrollmentId
          AND s.startDate <= :date
          AND (s.endDate IS NULL OR s.endDate >= :date)
        """,
    )
    fun findActiveByEnrollmentId(enrollmentId: UUID, date: LocalDate): List<FeeSuspension>

    /** (parentId, athleteId, enrollmentId) of every suspension in force on [date]; two are null per row. */
    @Query(
        """
        SELECT p.id, a.id, e.id FROM FeeSuspension s
        LEFT JOIN s.parent p
        LEFT JOIN s.athlete a
        LEFT JOIN s.enrollment e
        WHERE s.startDate <= :date
          AND (s.endDate IS NULL OR s.endDate >= :date)
        """,
    )
    fun findActiveTargets(date: LocalDate): List<Array<UUID?>>

    /**
     * Count distinct athletes suspended on [date], either directly or because their parent is
     * suspended (cascade). Computed in SQL rather than loading whole tables into memory.
     */
    @Query(
        value = """
        SELECT COUNT(*) FROM (
            SELECT s.athlete_id AS athlete_id
            FROM fee_suspensions s
            WHERE s.athlete_id IS NOT NULL
              AND s.start_date <= :date
              AND (s.end_date IS NULL OR s.end_date >= :date)
            UNION
            SELECT a.id AS athlete_id
            FROM fee_suspensions s
            JOIN athletes a ON a.parent_id = s.parent_id
            WHERE s.parent_id IS NOT NULL
              AND s.start_date <= :date
              AND (s.end_date IS NULL OR s.end_date >= :date)
        ) suspended_athletes
        """,
        nativeQuery = true,
    )
    fun countSuspendedAthletes(date: LocalDate): Long
}
