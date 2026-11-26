package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.FetchType
import jakarta.persistence.JoinColumn
import jakarta.persistence.ManyToOne
import jakarta.persistence.Table
import java.math.BigDecimal
import java.time.LocalDate
import org.hibernate.annotations.JdbcTypeCode
import org.hibernate.type.SqlTypes

@Entity
@Table(name = "ferias_desportivas_enrollments")
class FeriasDesportivasEnrollment(

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "edition_id", nullable = false)
    var edition: FeriasDesportivasEdition,

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "athlete_id")
    var athlete: Athlete? = null,

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "parent_id", nullable = false)
    var parent: Parent,

    @Column(name = "child_name", nullable = false)
    var childName: String,

    @Column(name = "child_birth_date", nullable = false)
    var childBirthDate: LocalDate,

    @Column(name = "child_nif", length = 9)
    var childNif: String? = null,

    @Column(name = "is_adcca_athlete", nullable = false)
    var isAdccaAthlete: Boolean = false,

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "selected_tiers", columnDefinition = "jsonb", nullable = false)
    var selectedTiers: List<SelectedTier> = emptyList(),

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "selected_days", columnDefinition = "jsonb", nullable = false)
    var selectedDays: List<String> = emptyList(),

    @Column(name = "total_amount", nullable = false, precision = 10, scale = 2)
    var totalAmount: BigDecimal,

    @Column(name = "billing_month", nullable = false, length = 7)
    var billingMonth: String,

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    var status: FeriasDesportivasEnrollmentStatus = FeriasDesportivasEnrollmentStatus.PENDING,

    /**
     * Whether this enrollment is on the waiting list (capacity was full at enrollment time).
     * Orthogonal to the billing [status]: waitlisted enrollments are never invoiced. When a
     * spot frees up, the enrollment is promoted by setting this back to false.
     */
    @Column(nullable = false)
    var waitlisted: Boolean = false,

    @Column(columnDefinition = "TEXT")
    var observations: String? = null,

    /** When the guardian declared the child fit for sport, with no contraindications (public form). */
    @Column(name = "health_declared_at")
    var healthDeclaredAt: java.time.Instant? = null,

) : BaseEntity()

data class SelectedTier(
    val tierId: String,
    val label: String,
    val quantity: Int = 1,
    val unitPrice: BigDecimal = BigDecimal.ZERO,
)

enum class FeriasDesportivasEnrollmentStatus {
    PENDING, INVOICED, CANCELLED
}
