package pt.adcca.repository

import java.util.Optional
import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
import pt.adcca.model.Athlete

@Suppress("TooManyFunctions")
interface AthleteRepository : JpaRepository<Athlete, UUID> {
    fun findByParentId(parentId: UUID): List<Athlete>

    fun findByParentIdIn(parentIds: Collection<UUID>): List<Athlete>

    /** The parent's athletes that are not archived. */
    fun findByParentIdAndDeletedAtIsNull(parentId: UUID): List<Athlete>

    fun findBySiblingClaimPendingTrueAndDeletedAtIsNull(): List<Athlete>

    fun findByCoachChildClaimPendingTrueAndDeletedAtIsNull(): List<Athlete>

    /** Every athlete of the parent with the given email, archived ones included, active first. */
    @Query(
        "SELECT a FROM Athlete a WHERE LOWER(a.parent.email) = LOWER(:email) " +
            "ORDER BY CASE WHEN a.deletedAt IS NULL THEN 0 ELSE 1 END, a.name",
    )
    fun findByParentEmail(email: String): List<Athlete>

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

    /**
     * Fetches potential identity-match candidates for duplicate detection. Matches when any strong
     * ID equals its normalized argument, OR when the first+last name key and birth date both match.
     *
     * IDs are compared through athlete_normalize_id (the same immutable normalization the lookup
     * indexes use), so callers pass already-normalized values. name_key is the trigger-maintained
     * "first::last" column (see [pt.adcca.service.identity.IdentityNormalizer.nameKey]), so middle-name
     * differences still surface as candidates. Archived (soft-deleted) athletes ARE included: a returning family
     * may have an archived record from a prior season. Anonymized (erased) athletes are not.
     *
     * Any of the id params may be null (no match on that field); pass null when the incoming
     * enrollment did not provide that ID.
     */
    @Query(
        value = """
            SELECT * FROM athletes a
            WHERE a.anonymized_at IS NULL
              AND ((CAST(:cc AS text) IS NOT NULL AND athlete_normalize_id(a.cc) = CAST(:cc AS text))
               OR (CAST(:nif AS text) IS NOT NULL AND athlete_normalize_id(a.nif) = CAST(:nif AS text))
               OR (CAST(:nameKey AS text) IS NOT NULL AND a.name_key = CAST(:nameKey AS text)
                   AND CAST(:birthDate AS date) IS NOT NULL AND a.birth_date = CAST(:birthDate AS date)))
        """,
        nativeQuery = true,
    )
    fun findIdentityMatchCandidates(
        cc: String?,
        nif: String?,
        nameKey: String?,
        birthDate: java.time.LocalDate?,
    ): List<Athlete>

    /**
     * Live athletes with an ACTIVE or WAITLISTED enrollment in [season] whose CC validity is set and
     * earlier than [cutoff]. Feeds the CC-expiry alert.
     */
    @Query(
        """
        SELECT DISTINCT a FROM Athlete a
        JOIN FETCH a.parent
        JOIN a.enrollments e
        JOIN e.activity act
        WHERE a.deletedAt IS NULL
        AND a.ccValidity IS NOT NULL
        AND a.ccValidity < :cutoff
        AND act.season = :season
        AND e.status IN (pt.adcca.model.EnrollmentStatus.ACTIVE, pt.adcca.model.EnrollmentStatus.WAITLISTED)
        """,
    )
    fun findEnrolledWithCcValidityBefore(cutoff: java.time.LocalDate, season: String): List<Athlete>

    // --- Soft-delete aware queries (mirrors ParentRepository) ---

    /** Athletes archived for [reason] since [since], newest first. */
    @Query(
        "SELECT a FROM Athlete a WHERE a.archivedReason = :reason AND a.deletedAt >= :since " +
            "ORDER BY a.deletedAt DESC",
    )
    fun findArchivedForReasonSince(reason: pt.adcca.model.ArchivedReason, since: java.time.Instant): List<Athlete>

    @Query("SELECT a FROM Athlete a WHERE a.deletedAt IS NULL")
    fun findAllActive(): List<Athlete>

    /** Active athletes with no ACTIVE or WAITLISTED enrollment in [season]: the ones that did not renew. */
    @Query(
        """
        SELECT a FROM Athlete a JOIN FETCH a.parent
        WHERE a.deletedAt IS NULL
          AND NOT EXISTS (
            SELECT 1 FROM Enrollment e
            WHERE e.athlete = a AND e.activity.season = :season
              AND e.status IN (pt.adcca.model.EnrollmentStatus.ACTIVE, pt.adcca.model.EnrollmentStatus.WAITLISTED)
          )
        ORDER BY a.name
        """,
    )
    fun findActiveWithoutLiveEnrollmentIn(season: String): List<Athlete>

    /** True while the parent still has an athlete that is not archived. */
    fun existsByParentIdAndDeletedAtIsNull(parentId: UUID): Boolean

    /**
     * Athletes that have at least one enrollment submission in the given season. Scopes admin list
     * views to a single season; an athlete appears in every season they submitted an enrollment for,
     * regardless of whether those enrollments were later cancelled (the submission row persists).
     * Active-only variant (excludes soft-deleted).
     */
    @Query(
        """
        SELECT DISTINCT a FROM Athlete a
        JOIN EnrollmentSubmission s ON s.athlete = a
        WHERE a.deletedAt IS NULL AND s.season = :season
        """,
    )
    fun findActiveBySeason(season: String): List<Athlete>

    /** As [findActiveBySeason] but includes soft-deleted (archived) athletes. */
    @Query(
        """
        SELECT DISTINCT a FROM Athlete a
        JOIN EnrollmentSubmission s ON s.athlete = a
        WHERE s.season = :season
        """,
    )
    fun findAllBySeason(season: String): List<Athlete>

    @Query("SELECT a FROM Athlete a WHERE a.id = :id AND a.deletedAt IS NULL")
    fun findActiveById(id: UUID): Optional<Athlete>

    /** [name] must already be LIKE-escaped (backslash as escape character), see AthleteService. */
    @Query(
        "SELECT a FROM Athlete a WHERE a.deletedAt IS NULL " +
            "AND LOWER(a.name) LIKE LOWER(CONCAT('%', :name, '%')) ESCAPE '\\'",
    )
    fun searchByNameActive(name: String): List<Athlete>

    @Query("SELECT DISTINCT a.parent.id FROM Athlete a WHERE a.id IN :ids")
    fun findParentIdsByIdIn(ids: Collection<UUID>): List<UUID>
}
