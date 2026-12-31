package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.Table
import java.util.UUID
import org.hibernate.annotations.JdbcTypeCode
import org.hibernate.type.SqlTypes

/**
 * One entry in an athlete's history. [athleteId] is a plain column, not a relation, so the
 * HARD_DELETED entry survives the athlete row.
 */
@Entity
@Table(name = "athlete_events")
class AthleteEvent(
    @Column(name = "athlete_id", nullable = false, updatable = false)
    val athleteId: UUID,

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30, updatable = false)
    val type: AthleteEventType,

    /** Why it was archived; only set on ARCHIVED. */
    @Enumerated(EnumType.STRING)
    @Column(length = 40, updatable = false)
    val reason: ArchivedReason? = null,

    /** "admin:<email>", "parent:<email>" or "system". */
    @Column(nullable = false, updatable = false)
    val actor: String,

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    var details: Map<String, String?>? = null,
) : BaseEntity()

enum class AthleteEventType {
    ARCHIVED,
    RESTORED,
    PARENT_CHANGED,
    ANONYMIZED,
    HARD_DELETED,
    ACTIVITY_ADDED,

    /** To another activity, or only its teams. */
    ACTIVITY_CHANGED,
    ACTIVITY_REMOVED,
}
