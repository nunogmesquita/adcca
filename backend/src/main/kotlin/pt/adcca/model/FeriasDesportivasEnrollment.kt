package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.FetchType
import jakarta.persistence.JoinColumn
import jakarta.persistence.ManyToOne
import jakarta.persistence.Table
import jakarta.persistence.Version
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

    /** The day rate the booking was made at; with the week and edition rates, a snapshot (see V34). */
    @Column(name = "price_per_day", precision = 10, scale = 2)
    var pricePerDay: BigDecimal? = null,

    @Column(name = "price_per_week", precision = 10, scale = 2)
    var pricePerWeek: BigDecimal? = null,

    @Column(name = "price_per_edition", precision = 10, scale = 2)
    var pricePerEdition: BigDecimal? = null,

    /** When the guardian declared the child fit for sport, with no contraindications (public form). */
    @Column(name = "health_declared_at")
    var healthDeclaredAt: java.time.Instant? = null,

) : BaseEntity() {
    @Version
    @Column(nullable = false)
    var version: Long = 0

    /** Whether the sibling discount applies ([discountPercent] off [grossAmount]). */
    @Column(name = "sibling_discount", nullable = false)
    var siblingDiscount: Boolean = false

    @Column(name = "discount_percent", precision = 5, scale = 2)
    var discountPercent: BigDecimal? = null

    /** The price before the sibling discount; [totalAmount] is what is charged. */
    @Column(name = "gross_amount", precision = 10, scale = 2)
    var grossAmount: BigDecimal? = null

    @Enumerated(EnumType.STRING)
    @Column(name = "sibling_claim_status", length = 20)
    var siblingClaimStatus: SiblingClaimStatus? = null

    /** Bookings of brothers and sisters in the same edition share it. */
    @Column(name = "sibling_group_id")
    var siblingGroupId: java.util.UUID? = null

    /** Whether the educator discount applies; only the bigger of it and the sibling one counts. */
    @Column(name = "educator_discount", nullable = false)
    var educatorDiscount: Boolean = false

    @Column(name = "educator_discount_percent", precision = 5, scale = 2)
    var educatorDiscountPercent: BigDecimal? = null

    @Enumerated(EnumType.STRING)
    @Column(name = "educator_claim_status", length = 20)
    var educatorClaimStatus: EducatorClaimStatus? = null

    /** The discount that applies: the bigger of sibling and educator, or null. */
    fun effectiveDiscountPercent(): BigDecimal? = listOfNotNull(
        discountPercent?.takeIf { siblingDiscount },
        educatorDiscountPercent?.takeIf { educatorDiscount },
    ).maxOrNull()
}

/** A new child's "child of an educator" answer: not checked yet, confirmed, or turned down. */
enum class EducatorClaimStatus { PENDING, CONFIRMED, REJECTED }

data class SelectedTier(
    val tierId: String,
    val label: String,
    val quantity: Int = 1,
    val unitPrice: BigDecimal = BigDecimal.ZERO,
)

/** The parent's "has a sibling" claim: not checked yet, checked and linked, or turned down. */
enum class SiblingClaimStatus { PENDING, LINKED, REJECTED }

enum class FeriasDesportivasEnrollmentStatus {
    PENDING, INVOICED, CANCELLED
}
