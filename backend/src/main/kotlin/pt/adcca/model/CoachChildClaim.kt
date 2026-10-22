package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.FetchType
import jakarta.persistence.JoinColumn
import jakarta.persistence.ManyToOne
import jakarta.persistence.Table
import java.time.Instant

/**
 * A parent's claim, made on the public enrollment form, that their child is a coach's child.
 * It is only recorded when the parent does not already match an active coach; an admin approves
 * it (which sets the parent's coach-child flag) or dismisses it.
 */
@Entity
@Table(name = "coach_child_claim")
class CoachChildClaim(

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "parent_id", nullable = false)
    var parent: Parent,

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    var status: CoachChildClaimStatus = CoachChildClaimStatus.PENDING,

    @Column(name = "resolved_at")
    var resolvedAt: Instant? = null,

) : BaseEntity()

enum class CoachChildClaimStatus {
    PENDING, APPROVED, DISMISSED
}
