package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.Table
import java.time.Instant
import java.util.UUID

/**
 * A suspected-duplicate athlete flagged for admin review. Created when a new or edited athlete
 * resembles an existing one, either by a shared strong ID ([DuplicateMatchType.CONFIDENT]) or by
 * name + birth date ([DuplicateMatchType.NEAR_MISS]). Non-blocking: the save proceeds; an admin
 * resolves (after reassigning) or dismisses (confirming the two athletes are genuinely distinct).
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

    @Enumerated(EnumType.STRING)
    @Column(name = "match_type", nullable = false, length = 20)
    var matchType: DuplicateMatchType = DuplicateMatchType.NEAR_MISS,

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

/** How the pair matched: a shared strong ID, or only first+last name and birth date. */
enum class DuplicateMatchType {
    CONFIDENT, NEAR_MISS
}
