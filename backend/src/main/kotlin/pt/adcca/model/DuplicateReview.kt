package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.Table
import java.time.Instant
import java.util.UUID

/**
 * A suspected-duplicate athlete flagged for admin review. Created when a new enrollment resembles
 * an existing athlete by name + birth date (a NEAR_MISS: no strong-ID confirmation). Non-blocking:
 * the enrollment proceeds; an admin resolves (after reassigning) or dismisses (confirming the two
 * athletes are genuinely distinct).
 */
@Entity
@Table(name = "duplicate_review")
class DuplicateReview(

    @Column(name = "new_athlete_id", nullable = false)
    var newAthleteId: UUID,

    @Column(name = "matched_athlete_id", nullable = false)
    var matchedAthleteId: UUID,

    @Column(name = "pair_key", nullable = false, length = 73)
    var pairKey: String,

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    var status: DuplicateReviewStatus = DuplicateReviewStatus.PENDING,

    @Column(name = "resolved_at")
    var resolvedAt: Instant? = null,

) : BaseEntity() {

    companion object {
        /** Order-independent key for a pair of athletes, so dismissal covers the pair either way. */
        fun pairKeyOf(a: UUID, b: UUID): String {
            val (first, second) = listOf(a.toString(), b.toString()).sorted()
            return "$first:$second"
        }
    }
}

enum class DuplicateReviewStatus {
    PENDING, RESOLVED, DISMISSED
}
