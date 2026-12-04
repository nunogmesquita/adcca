package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.FetchType
import jakarta.persistence.GeneratedValue
import jakarta.persistence.GenerationType
import jakarta.persistence.Id
import jakarta.persistence.JoinColumn
import jakarta.persistence.ManyToOne
import jakarta.persistence.PrePersist
import jakarta.persistence.Table
import jakarta.persistence.Version
import java.math.BigDecimal
import java.time.Instant
import java.util.UUID

/**
 * Money the club owes back for a summer camp place, refunded by hand (never account credit). It
 * belongs to exactly one Férias booking or one Colónias place.
 */
@Entity
@Table(name = "camp_refunds")
class CampRefund(

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "ferias_enrollment_id")
    var feriasEnrollment: FeriasDesportivasEnrollment? = null,

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "colonias_enrollment_id")
    var coloniasEnrollment: ColoniasEnrollment? = null,

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    var source: CampRefundSource,

    @Column(nullable = false, precision = 10, scale = 2)
    var amount: BigDecimal,

    @Column(nullable = false, length = 500)
    var reason: String,

    @Column(name = "refunded_at")
    var refundedAt: Instant? = null,

    @Column(name = "refunded_by")
    var refundedBy: String? = null,
) {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(updatable = false, nullable = false)
    var id: UUID? = null

    @Version
    @Column(nullable = false)
    var version: Long = 0

    @Column(name = "created_at", nullable = false, updatable = false)
    var createdAt: Instant? = null

    @PrePersist
    fun prePersist() {
        if (createdAt == null) createdAt = Instant.now()
    }
}

/**
 * Why money is owed back: the place got cheaper after it was paid ([REDUCTION], which counts against
 * what the place is billed), or a payment landed on a reference that was no longer valid
 * ([SUPERSEDED_PAYMENT], money that never reached an invoice line).
 */
enum class CampRefundSource { REDUCTION, SUPERSEDED_PAYMENT }
