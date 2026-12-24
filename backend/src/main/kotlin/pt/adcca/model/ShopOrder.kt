package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.Table
import jakarta.persistence.Version
import java.math.BigDecimal
import java.time.Instant
import java.util.UUID
import org.hibernate.annotations.JdbcTypeCode
import org.hibernate.type.SqlTypes

/** An order placed in the public Loja by someone without an account, paid before it is prepared. */
@Entity
@Table(name = "shop_orders")
class ShopOrder(

    /** "L-0001", what the buyer and the club call it. */
    @Column(name = "order_number", nullable = false, updatable = false, length = 20)
    var orderNumber: String,

    /** Opens the order's page and its payment page: whoever has it needs no sign-in. Never logged. */
    @Column(name = "access_token", nullable = false, updatable = false, length = 64)
    var accessToken: String,

    /** Made by the browser, so a repeated submission returns the same order instead of a second one. */
    @Column(name = "client_request_id", nullable = false, updatable = false)
    var clientRequestId: UUID,

    @Column(name = "buyer_name")
    var buyerName: String?,

    @Column(name = "buyer_email")
    var buyerEmail: String?,

    @Column(name = "buyer_phone", length = 20)
    var buyerPhone: String?,

    /** What was bought, with the name, size and price of that moment. */
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "items", columnDefinition = "jsonb", nullable = false)
    override var items: List<OrderItem>,

    @Column(name = "total_amount", nullable = false, updatable = false, precision = 10, scale = 2)
    var totalAmount: BigDecimal,

    /** An unpaid order lapses then: it can no longer be paid and nobody is told. */
    @Column(name = "expires_at", nullable = false)
    var expiresAt: Instant,

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    override var status: EquipmentOrderStatus = EquipmentOrderStatus.PENDING,

    @Enumerated(EnumType.STRING)
    @Column(name = "payment_status", nullable = false, length = 20)
    var paymentStatus: ShopPaymentStatus = ShopPaymentStatus.UNPAID,

    /** When the payment that settled the order was made; stays set after a refund. */
    @Column(name = "paid_at")
    var paidAt: Instant? = null,

    @Column(name = "pickup_email_sent_at")
    var pickupEmailSentAt: Instant? = null,

    /** When name, email and phone were erased; null while the order still has them. */
    @Column(name = "anonymized_at")
    var anonymizedAt: Instant? = null,

) : BaseEntity(), DeliverableOrder {

    @Version
    @Column(nullable = false)
    var version: Long = 0

    fun hasLapsed(now: Instant): Boolean = paidAt == null && !expiresAt.isAfter(now)
}

/** Follows the payment and the order's [ShopRefund]s; the admin never sets it by hand. */
enum class ShopPaymentStatus {
    UNPAID,
    PAID,

    /** The club still has money to give back. */
    REFUND_DUE,

    /** Everything the buyer paid was given back. */
    REFUNDED,
}
