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

@Entity
@Table(name = "ifthenpay_transactions")
class IfthenpayTransaction(

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "invoice_id")
    var invoice: Invoice? = null,

    @Column(name = "order_id", nullable = false, length = 100)
    var orderId: String,

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    var method: PaymentMethod = PaymentMethod.MBWAY_LINK,

    /** The amount this instrument was issued for; the callback must report exactly this. */
    @Column(nullable = false, precision = 10, scale = 2)
    var amount: BigDecimal,

    @Column(name = "transaction_id", length = 100)
    var transactionId: String? = null,

    @Column(name = "pay_link_url", length = 500)
    var payLinkUrl: String? = null,

    @Column(name = "method_used", length = 30)
    var methodUsed: String? = null,

    /** Multibanco only: the entity and reference the parent pays at an ATM or in homebanking. */
    @Column(length = 10)
    var entity: String? = null,

    @Column(length = 20)
    var reference: String? = null,

    @Column(name = "request_id", length = 100)
    var requestId: String? = null,

    /** Pay By Link only: the code ifthenpay returns alongside the link. */
    @Column(name = "pin_code", length = 30)
    var pinCode: String? = null,

    /** Last moment the parent can still pay with this instrument. */
    @Column(name = "expires_at")
    var expiresAt: Instant? = null,

    @Column(name = "paid_at")
    var paidAt: Instant? = null,

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    var status: TransactionStatus = TransactionStatus.PENDING,

    /** The Loja order it pays, when it does not pay an [invoice]: exactly one of the two is set. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "shop_order_id")
    var shopOrder: ShopOrder? = null,

    /** Direct MB WAY only: the last digits of the number the request went to. */
    @Column(name = "payer_phone_end", length = 3)
    var payerPhoneEnd: String? = null,

) : BaseEntity()

enum class PaymentMethod {
    MULTIBANCO,

    /** An ifthenpay link that ends in an MB WAY payment. */
    MBWAY_LINK,

    /** A request sent to the payer's phone from our own payment page, with minutes to accept it. */
    MBWAY_DIRECT,
}

enum class TransactionStatus {
    PENDING,
    PAID,
    EXPIRED,
    FAILED,

    /** MB WAY only: the payer said no. */
    REFUSED,

    /** Replaced by a newer instrument (amount changed, or it expired and was reissued). */
    SUPERSEDED,

    /**
     * Paid, but the invoice or Loja order could not take it (already paid or cancelled): the amount went
     * to the parent's credit, or is owed back to the buyer.
     */
    CREDITED,
    ;

    companion object {
        /** The money arrived. */
        val SETTLED = setOf(PAID, CREDITED)
    }
}
