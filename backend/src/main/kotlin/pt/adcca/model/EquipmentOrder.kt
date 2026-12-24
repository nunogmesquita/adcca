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
@Table(name = "equipment_orders")
class EquipmentOrder(

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "athlete_id")
    var athlete: Athlete? = null,

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "parent_id")
    var parent: Parent? = null,

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "coach_id")
    var coach: Coach? = null,

    @Column(name = "recipient_name")
    var recipientName: String? = null,

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "items", columnDefinition = "jsonb", nullable = false)
    override var items: List<OrderItem> = emptyList(),

    /** The complete kits in [items], each charged at its kit-group price instead of its items'. */
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "kits", columnDefinition = "jsonb", nullable = false)
    var kits: List<OrderKit> = emptyList(),

    @Column(name = "total_amount", nullable = false, precision = 10, scale = 2)
    var totalAmount: BigDecimal,

    @Column(name = "billing_month", nullable = false, length = 7)
    var billingMonth: String,

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    override var status: EquipmentOrderStatus = EquipmentOrderStatus.PENDING,

    @Enumerated(EnumType.STRING)
    @Column(name = "payment_status", nullable = false, length = 20)
    var paymentStatus: PaymentStatus = PaymentStatus.NOT_INVOICED,

    @Column(name = "override_amount", precision = 10, scale = 2)
    var overrideAmount: BigDecimal? = null,

    @Column(name = "override_reason")
    var overrideReason: String? = null,

    /** When the "ready for pickup at HQ" email was last sent for this order (null if never). */
    @Column(name = "pickup_email_sent_at")
    var pickupEmailSentAt: java.time.Instant? = null,

) : BaseEntity(), DeliverableOrder

/** An order whose lines are handed over one by one: a club equipment order or a Loja order. */
interface DeliverableOrder {
    var items: List<OrderItem>
    var status: EquipmentOrderStatus
}

data class OrderItem(
    val itemId: String,
    val name: String,
    val quantity: Int = 1,
    val price: BigDecimal = BigDecimal.ZERO,
    val size: String? = null,
    val isKitItem: Boolean = false,
    val kitGroup: String? = null,
    /** Handed over to the athlete or coach. A line is delivered whole: there are no partial counts. */
    val delivered: Boolean = false,
    /** The day [delivered] was ticked; null when not delivered, or for orders completed before it was recorded. */
    val deliveredOn: LocalDate? = null,
)

/** [quantity] complete kits of [group], each charged [price] (the kit-group price when ordered). */
data class OrderKit(
    val group: String,
    val quantity: Int,
    val price: BigDecimal,
)

/**
 * [PARTIALLY_DELIVERED] and [COMPLETED] follow the lines' [OrderItem.delivered] ticks: see [EquipmentDelivery].
 */
enum class EquipmentOrderStatus {
    PENDING, AWAITING, PARTIALLY_DELIVERED, COMPLETED, CANCELLED
}

enum class PaymentStatus {
    NOT_INVOICED, INVOICED, PAID
}
