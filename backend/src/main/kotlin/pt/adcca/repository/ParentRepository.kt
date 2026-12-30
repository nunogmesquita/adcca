package pt.adcca.repository

import java.util.Optional
import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
import pt.adcca.model.Parent

interface ParentRepository : JpaRepository<Parent, UUID> {

    /** Locks the parent row so two sign-ups of the same family run one after the other. */
    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT p FROM Parent p WHERE p.id = :id")
    fun lockById(id: UUID): Parent?

    @Query("SELECT p FROM Parent p WHERE LOWER(p.email) = LOWER(:email) AND p.deletedAt IS NULL")
    fun findByEmail(email: String): Optional<Parent>

    @Query("SELECT p FROM Parent p WHERE p.deletedAt IS NULL ORDER BY p.name")
    fun findAllActive(): List<Parent>

    /** Active EEs brought back from the archive by a new sign-up since [since]. */
    @Query(
        "SELECT p FROM Parent p WHERE p.deletedAt IS NULL AND p.reactivatedAt > :since ORDER BY p.reactivatedAt DESC",
    )
    fun findReactivatedSince(since: java.time.Instant): List<Parent>

    /**
     * Active EEs known only from summer camps: a Férias or Colónias booking, and no athlete, no
     * co-guarded athlete and no club enrolment. They stay out of the EE list unless asked for.
     */
    @Query(
        """
        SELECT p.id FROM Parent p
        WHERE p.deletedAt IS NULL
          AND (EXISTS (SELECT 1 FROM FeriasDesportivasEnrollment f WHERE f.parent = p)
               OR EXISTS (SELECT 1 FROM ColoniasEnrollment c WHERE c.parent = p))
          AND NOT EXISTS (SELECT 1 FROM Athlete a WHERE a.parent = p)
          AND NOT EXISTS (SELECT 1 FROM AthleteCoGuardian g WHERE g.parent = p)
          AND NOT EXISTS (SELECT 1 FROM EnrollmentSubmission s WHERE s.parent = p)
        """,
    )
    fun findCampOnlyIds(): List<java.util.UUID>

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

    /** Every parent, archived ones included; not the ones erased for good. */
    @Query("SELECT p FROM Parent p WHERE p.anonymizedAt IS NULL ORDER BY p.name")
    fun findAllNotErased(): List<Parent>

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
