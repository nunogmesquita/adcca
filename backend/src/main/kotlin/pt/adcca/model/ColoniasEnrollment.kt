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

@Entity
@Table(name = "colonias_enrollments")
class ColoniasEnrollment(

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "edition_id", nullable = false)
    var edition: ColoniasEdition,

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

    @Column(name = "school_year", length = 50)
    var schoolYear: String? = null,

    @Column(nullable = false, precision = 10, scale = 2)
    var amount: BigDecimal,

    @Column(name = "billing_month", nullable = false, length = 7)
    var billingMonth: String,

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    var status: ColoniasEnrollmentStatus = ColoniasEnrollmentStatus.PENDING,

    /**
     * Whether this enrollment is on the waiting list (capacity was full at enrollment time).
     * Orthogonal to the billing [status]: waitlisted enrollments are never invoiced. When a
     * spot frees up, the enrollment is promoted by setting this back to false.
     */
    @Column(nullable = false)
    var waitlisted: Boolean = false,

    @Column(columnDefinition = "TEXT")
    var observations: String? = null,

) : BaseEntity() {
    @Version
    @Column(nullable = false)
    var version: Long = 0
}

enum class ColoniasEnrollmentStatus {
    PENDING, INVOICED, CANCELLED
}
