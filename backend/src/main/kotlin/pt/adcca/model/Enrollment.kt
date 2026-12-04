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
import java.time.Instant
import java.time.LocalDate
import pt.adcca.config.BusinessTime

@Entity
@Table(name = "enrollments")
class Enrollment(

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "submission_id", nullable = false)
    var submission: EnrollmentSubmission,

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "athlete_id", nullable = false)
    var athlete: Athlete,

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "activity_id", nullable = false)
    var activity: Activity,

    /**
     * The date from which this enrollment is billed: the later of the activity start date and the
     * date the enrollment became ACTIVE. Drives the join-month proration tier (see [BillingCalendar]).
     * Defaults to today; production enrollment paths set it explicitly via
     * [BillingCalendar.effectiveStartDate].
     */
    @Column(name = "effective_start_date", nullable = false)
    var effectiveStartDate: LocalDate = BusinessTime.today(),

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    var status: EnrollmentStatus = EnrollmentStatus.ACTIVE,

    @Column(name = "fee_override_amount", precision = 10, scale = 2)
    var feeOverrideAmount: BigDecimal? = null,

    @Column(name = "fee_override_note", length = 500)
    var feeOverrideNote: String? = null,

    /**
     * Admin override of the join-month proration percentage (0-100). When null, the default tier
     * from [BillingCalendar] applies. Only affects the enrollment's first billed (join) month.
     */
    @Column(name = "join_month_fee_percentage")
    var joinMonthFeePercentage: Int? = null,

    /** When the enrollment was cancelled; null while it has not been. */
    @Column(name = "cancelled_at")
    var cancelledAt: Instant? = null,

    /**
     * The waitlisted enrollment that will take this one's place: the parent swapped to a full
     * activity and keeps this one until that gets a place, then this one is cancelled.
     */
    @Column(name = "replaced_by_enrollment_id")
    var replacedByEnrollmentId: java.util.UUID? = null,

    /**
     * When an admin decided what happens to the invoices that already carried this cancelled
     * enrollment's charges; null while that is still open.
     */
    @Column(name = "billing_settled_at")
    var billingSettledAt: Instant? = null,

) : BaseEntity()

enum class EnrollmentStatus {
    ACTIVE, WAITLISTED, CANCELLED, COMPLETED
}
