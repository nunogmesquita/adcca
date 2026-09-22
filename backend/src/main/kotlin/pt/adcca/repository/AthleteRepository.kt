package pt.adcca.repository

import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
import pt.adcca.model.Athlete
import java.util.Optional
import java.util.UUID

interface AthleteRepository : JpaRepository<Athlete, UUID> {
    fun findByParentId(parentId: UUID): List<Athlete>

    @Query(
        """
        SELECT DISTINCT a FROM Athlete a
        JOIN FETCH a.parent
        JOIN a.enrollments e
        JOIN e.activity act
        WHERE MONTH(a.birthDate) = :month
        AND DAY(a.birthDate) = :day
        AND e.status = pt.adcca.model.EnrollmentStatus.ACTIVE
        AND act.season = :season
        """,
    )
    fun findBirthdayAthletesWithActiveEnrollment(month: Int, day: Int, season: String): List<Athlete>

    @Query("SELECT a FROM Athlete a WHERE LOWER(a.name) LIKE LOWER(CONCAT('%', :name, '%'))")
    fun searchByName(name: String): List<Athlete>

    // --- Soft-delete aware queries (mirrors ParentRepository) ---

    @Query("SELECT a FROM Athlete a WHERE a.deletedAt IS NULL")
    fun findAllActive(): List<Athlete>

    @Query("SELECT a FROM Athlete a WHERE a.id = :id AND a.deletedAt IS NULL")
    fun findActiveById(id: UUID): Optional<Athlete>

    @Query(
        "SELECT a FROM Athlete a WHERE a.deletedAt IS NULL AND LOWER(a.name) LIKE LOWER(CONCAT('%', :name, '%'))",
    )
    fun searchByNameActive(name: String): List<Athlete>
}
