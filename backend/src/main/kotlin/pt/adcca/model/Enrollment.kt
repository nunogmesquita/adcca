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

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    var status: EnrollmentStatus = EnrollmentStatus.ACTIVE,

    @Column(name = "fee_override_amount", precision = 10, scale = 2)
    var feeOverrideAmount: BigDecimal? = null,

    @Column(name = "fee_override_note", length = 500)
    var feeOverrideNote: String? = null,

) : BaseEntity()

enum class EnrollmentStatus {
    ACTIVE, WAITLISTED, CANCELLED, COMPLETED
}
