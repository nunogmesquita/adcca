package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.FetchType
import jakarta.persistence.JoinColumn
import jakarta.persistence.ManyToOne
import jakarta.persistence.Table

@Entity
@Table(name = "enrollments")
class Enrollment(

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "submission_id", nullable = false)
    var submission: EnrollmentSubmission,

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "athlete_id", nullable = false)
    var athlete: Athlete,

    @Column(nullable = false, length = 50)
    var sport: String,

    @Column(name = "level_group", nullable = false, length = 50)
    var levelGroup: String,

    /** Assigned by admin later — null means not yet assigned to a specific team */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "activity_id")
    var activity: Activity? = null,

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    var status: EnrollmentStatus = EnrollmentStatus.ACTIVE,

    @Column(name = "fee_override_amount", precision = 10, scale = 2)
    var feeOverrideAmount: java.math.BigDecimal? = null,

    @Column(name = "fee_override_note", length = 500)
    var feeOverrideNote: String? = null,

) : BaseEntity()

enum class EnrollmentStatus {
    ACTIVE, CANCELLED, COMPLETED
}
