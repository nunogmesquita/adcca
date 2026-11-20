package pt.adcca.repository

import java.util.Optional
import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
import pt.adcca.model.Parent

interface ParentRepository : JpaRepository<Parent, UUID> {

    @Query("SELECT p FROM Parent p WHERE LOWER(p.email) = LOWER(:email) AND p.deletedAt IS NULL")
    fun findByEmail(email: String): Optional<Parent>

    @Query(
        """
        SELECT p FROM Parent p
        WHERE p.deletedAt IS NULL
          AND (LOWER(p.name) LIKE LOWER(CONCAT('%', :query, '%'))
           OR LOWER(p.email) LIKE LOWER(CONCAT('%', :query, '%')))
        ORDER BY p.name
        """,
    )
    fun searchByNameOrEmail(query: String): List<Parent>

    @Query("SELECT p FROM Parent p WHERE p.deletedAt IS NULL ORDER BY p.name")
    fun findAllActive(): List<Parent>

    /**
     * Parents with at least one enrollment submission in the given season. Scopes the admin parents
     * list to a single season, mirroring the athletes list. Active-only (excludes soft-deleted).
     */
    @Query(
        """
        SELECT DISTINCT p FROM Parent p
        JOIN EnrollmentSubmission s ON s.parent = p
        WHERE p.deletedAt IS NULL AND s.season = :season
        ORDER BY p.name
        """,
    )
    fun findActiveBySeason(season: String): List<Parent>

    /** As [findActiveBySeason] but includes soft-deleted parents. */
    @Query(
        """
        SELECT DISTINCT p FROM Parent p
        JOIN EnrollmentSubmission s ON s.parent = p
        WHERE s.season = :season
        ORDER BY p.name
        """,
    )
    fun findAllBySeason(season: String): List<Parent>

    @Query("SELECT p FROM Parent p WHERE p.nif = :nif AND p.deletedAt IS NULL")
    fun findActiveByNif(nif: String): List<Parent>

    @Query("SELECT p FROM Parent p WHERE p.id = :id AND p.deletedAt IS NULL")
    fun findActiveById(id: UUID): Optional<Parent>

    @Query("SELECT p FROM Parent p WHERE p.id = :id")
    fun findByIdIncludingDeleted(id: UUID): Optional<Parent>

    @Query("SELECT p FROM Parent p WHERE LOWER(p.email) = LOWER(:email)")
    fun findByEmailIncludingDeleted(email: String): Optional<Parent>

    @Query("SELECT p FROM Parent p ORDER BY p.name")
    fun findAllIncludingDeleted(): List<Parent>

    @Query(
        """
        SELECT p FROM Parent p
        WHERE LOWER(p.name) LIKE LOWER(CONCAT('%', :query, '%'))
           OR LOWER(p.email) LIKE LOWER(CONCAT('%', :query, '%'))
        ORDER BY p.name
        """,
    )
    fun searchByNameOrEmailIncludingDeleted(query: String): List<Parent>

    /**
     * Guardians with a CC validity set and earlier than [cutoff] who are the main guardian of an athlete
     * not archived, enrolled or not. Feeds the guardians' CC-expiry alert.
     */
    @org.springframework.data.jpa.repository.Query(
        """
        SELECT DISTINCT p FROM Parent p
        WHERE p.deletedAt IS NULL
        AND p.anonymizedAt IS NULL
        AND p.ccValidity IS NOT NULL
        AND p.ccValidity < :cutoff
        AND EXISTS (
            SELECT 1 FROM Athlete a
            WHERE a.parent = p
            AND a.deletedAt IS NULL
            AND a.anonymizedAt IS NULL
        )
        """,
    )
    fun findGuardiansWithCcValidityBefore(cutoff: java.time.LocalDate): List<Parent>
}
