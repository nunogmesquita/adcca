package pt.adcca.repository

import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
import pt.adcca.model.FeeSuspension
import java.time.LocalDate
import java.util.UUID

interface FeeSuspensionRepository : JpaRepository<FeeSuspension, UUID> {
    fun findByParentId(parentId: UUID): List<FeeSuspension>
    fun findByAthleteId(athleteId: UUID): List<FeeSuspension>
    fun findByEnrollmentId(enrollmentId: UUID): List<FeeSuspension>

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
}
