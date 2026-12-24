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

/** Money the club owes a Loja buyer, paid back by hand and then ticked as done. */
@Entity
@Table(name = "shop_refunds")
class ShopRefund(

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "shop_order_id", nullable = false)
    var order: ShopOrder,

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    var source: ShopRefundSource,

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
 * Why money is owed back. [ofTheSale] tells refunds of the money that settled the order (they come off
 * its sales) from payments that never settled it, such as a second payment for the same order.
 */
enum class ShopRefundSource(val ofTheSale: Boolean) {
    CANCELLATION(true),
    RETURN(true),
    EXTRA_PAYMENT(false),
}
