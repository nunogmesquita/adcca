package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.Table
import java.time.Instant
import java.util.UUID
import org.hibernate.annotations.JdbcTypeCode
import org.hibernate.type.SqlTypes

/**
 * One save of a family's data, or a parent's request to change their sign-in email. Parent rows show
 * in the admin bell until [seenAt] is set; the family sees every row as its "Alterações".
 */
@Entity
@Table(name = "parent_change_log")
class ParentChangeLog(
    @Column(name = "parent_id", nullable = false, updatable = false)
    val parentId: UUID,

    /** The child whose data changed; null for the parent's own data. */
    @Column(name = "athlete_id", updatable = false)
    val athleteId: UUID? = null,

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30, updatable = false)
    val kind: ParentChangeKind,

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20, updatable = false)
    val actor: ParentChangeActor,

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb", nullable = false)
    var changes: List<FieldChange> = emptyList(),

    @Column(name = "out_of_age_group", nullable = false, updatable = false)
    val outOfAgeGroup: Boolean = false,

    @Column(name = "requested_email", updatable = false)
    val requestedEmail: String? = null,

    @Column(columnDefinition = "TEXT", updatable = false)
    val note: String? = null,

    @Enumerated(EnumType.STRING)
    @Column(length = 20)
    var status: ParentChangeStatus? = null,

    @Column(name = "resolution_note", columnDefinition = "TEXT")
    var resolutionNote: String? = null,

    @Column(name = "resolved_at")
    var resolvedAt: Instant? = null,

    @Column(name = "resolved_by")
    var resolvedBy: String? = null,

    @Column(name = "seen_at")
    var seenAt: Instant? = null,

    @Column(name = "seen_by")
    var seenBy: String? = null,
) : BaseEntity()

/** A field's old and new value, as text. */
data class FieldChange(val field: String = "", val from: String? = null, val to: String? = null)

enum class ParentChangeKind { EDIT, EMAIL_CHANGE_REQUEST, CONSENT, DOCUMENT }

enum class ParentChangeActor { PARENT, ADMIN }

enum class ParentChangeStatus { PENDING, APPLIED, REJECTED }
