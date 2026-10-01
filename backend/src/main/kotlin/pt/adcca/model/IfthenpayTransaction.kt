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
@Table(name = "ifthenpay_transactions")
class IfthenpayTransaction(

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "invoice_id", nullable = false)
    var invoice: Invoice,

    @Column(name = "order_id", nullable = false, length = 100)
    var orderId: String,

    @Column(name = "transaction_id", length = 100)
    var transactionId: String? = null,

    @Column(name = "pay_link_url", length = 500)
    var payLinkUrl: String? = null,

    @Column(name = "method_used", length = 30)
    var methodUsed: String? = null,

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    var status: TransactionStatus = TransactionStatus.PENDING,

) : BaseEntity()

enum class TransactionStatus {
    PENDING,
    PAID,
    EXPIRED,
    FAILED,

    /** A payment callback arrived for an invoice that had already been cancelled — flagged for admin follow-up. */
    PAID_ON_CANCELLED,
}
