package pt.adcca.repository

import java.util.UUID
import java.time.Instant
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Modifying
import org.springframework.data.jpa.repository.Query
import pt.adcca.model.DuplicateReview
import pt.adcca.model.DuplicateReviewStatus

interface DuplicateReviewRepository : JpaRepository<DuplicateReview, UUID> {

    fun findByStatusOrderByCreatedAtDesc(status: DuplicateReviewStatus): List<DuplicateReview>

    fun existsByPairKeyAndStatus(pairKey: String, status: DuplicateReviewStatus): Boolean

    fun findByPairKeyAndStatus(pairKey: String, status: DuplicateReviewStatus): DuplicateReview?

    @Query(
        """
        SELECT r FROM DuplicateReview r
        WHERE r.status = pt.adcca.model.DuplicateReviewStatus.PENDING
        AND (r.newAthleteId = :athleteId OR r.matchedAthleteId = :athleteId)
        """,
    )
    fun findPendingForAthlete(athleteId: UUID): List<DuplicateReview>

    /** Marks every PENDING review involving [athleteId] as RESOLVED. Returns the number closed. */
    @Modifying
    @Query(
        """
        UPDATE DuplicateReview r
        SET r.status = pt.adcca.model.DuplicateReviewStatus.RESOLVED, r.resolvedAt = :now
        WHERE r.status = pt.adcca.model.DuplicateReviewStatus.PENDING
        AND (r.newAthleteId = :athleteId OR r.matchedAthleteId = :athleteId)
        """,
    )
    fun resolvePendingForAthlete(athleteId: UUID, now: Instant): Int
}
