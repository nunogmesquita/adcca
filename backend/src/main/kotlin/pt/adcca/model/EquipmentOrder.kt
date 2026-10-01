package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.FetchType
import jakarta.persistence.JoinColumn
import jakarta.persistence.ManyToOne
import jakarta.persistence.Table
import org.hibernate.annotations.JdbcTypeCode
import org.hibernate.type.SqlTypes
import java.math.BigDecimal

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
    var items: List<OrderItem> = emptyList(),

    @Column(name = "total_amount", nullable = false, precision = 10, scale = 2)
    var totalAmount: BigDecimal,

    @Column(name = "billing_month", nullable = false, length = 7)
    var billingMonth: String,

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    var status: EquipmentOrderStatus = EquipmentOrderStatus.PENDING,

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

) : BaseEntity()

data class OrderItem(
    val itemId: String,
    val name: String,
    val quantity: Int = 1,
    val price: BigDecimal = BigDecimal.ZERO,
    val size: String? = null,
    val isKitItem: Boolean = false,
    val kitGroup: String? = null,
)

enum class EquipmentOrderStatus {
    PENDING, AWAITING, COMPLETED, CANCELLED
}

enum class PaymentStatus {
    NOT_INVOICED, INVOICED, PAID
}
