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

@Entity
@Table(name = "colonia_enrollments")
class ColoniaEnrollment(

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "edition_id", nullable = false)
    var edition: ColoniaEdition,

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
    var status: ColoniaEnrollmentStatus = ColoniaEnrollmentStatus.PENDING,

    @Column(columnDefinition = "TEXT")
    var observations: String? = null,

) : BaseEntity()

enum class ColoniaEnrollmentStatus {
    PENDING, WAITLISTED, INVOICED, CANCELLED
}
