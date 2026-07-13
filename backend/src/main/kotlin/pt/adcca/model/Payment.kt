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
import java.time.YearMonth

@Entity
@Table(name = "payments")
class Payment(

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "enrollment_id", nullable = false)
    var enrollment: Enrollment,

    @Column(name = "reference_month", nullable = false)
    var referenceMonth: YearMonth,

    @Column(nullable = false)
    var amount: BigDecimal,

    @Column(name = "mb_reference")
    var mbReference: String? = null,

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    var status: PaymentStatus = PaymentStatus.PENDING,

    @Column(name = "paid_at")
    var paidAt: Instant? = null,

) : BaseEntity()

enum class PaymentStatus {
    PENDING, PAID, OVERDUE, CANCELLED
}
