package pt.adcca.model

import jakarta.persistence.CascadeType
import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.FetchType
import jakarta.persistence.JoinColumn
import jakarta.persistence.ManyToOne
import jakarta.persistence.OneToMany
import jakarta.persistence.Table
import jakarta.persistence.Version
import java.math.BigDecimal
import java.time.Instant
import java.time.LocalDate

@Entity
@Table(name = "invoices")
class Invoice(

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "parent_id", nullable = false)
    var parent: Parent,

    @Column(name = "reference_month", nullable = false, length = 7)
    var referenceMonth: String,

    @Column(name = "gross_amount", nullable = false, precision = 10, scale = 2)
    var grossAmount: BigDecimal,

    @Column(name = "credit_applied", nullable = false, precision = 10, scale = 2)
    var creditApplied: BigDecimal = BigDecimal.ZERO,

    @Column(name = "net_amount", nullable = false, precision = 10, scale = 2)
    var netAmount: BigDecimal,

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    var status: InvoiceStatus = InvoiceStatus.DRAFT,

    @Column(name = "pay_link_url", length = 500)
    var payLinkUrl: String? = null,

    /** True for invoices generated outside the monthly batch (e.g. a late-joiner catch-up invoice). */
    @Column(name = "off_cycle", nullable = false)
    var offCycle: Boolean = false,

    @Column(name = "sent_at")
    var sentAt: Instant? = null,

    @Column(name = "paid_at")
    var paidAt: Instant? = null,

    /** Printed as "Vencimento"; set when the invoice is first sent. After it, the invoice goes OVERDUE. */
    @Column(name = "due_date")
    var dueDate: LocalDate? = null,

    @Column(name = "last_reminder_at")
    var lastReminderAt: Instant? = null,

    /** Formatted receipt number "YYYY/NNNN", allocated once when the invoice is paid. */
    @Column(name = "receipt_number", length = 20)
    var receiptNumber: String? = null,

    @Column(name = "receipt_year")
    var receiptYear: Int? = null,

    @Column(name = "receipt_sequence")
    var receiptSequence: Int? = null,

    /** Formatted Nota de Pagamento number "YYYY/N", allocated when the invoice is first sent. */
    @Column(name = "payment_note_number", length = 20)
    var paymentNoteNumber: String? = null,

    @Column(name = "payment_note_year")
    var paymentNoteYear: Int? = null,

    @Column(name = "payment_note_sequence")
    var paymentNoteSequence: Int? = null,

    @OneToMany(mappedBy = "invoice", cascade = [CascadeType.ALL], orphanRemoval = true)
    var lineItems: MutableList<InvoiceLineItem> = mutableListOf(),

) : BaseEntity() {
    @Version
    @Column(nullable = false)
    var version: Long = 0

    /** Opens the invoice's payment page: whoever has it needs no sign-in. Never logged. */
    @Column(name = "payment_token", nullable = false, updatable = false, length = 64)
    var paymentToken: String = PrivateToken.next()

    /**
     * The Férias edition a Férias invoice is for (they bill nothing else), or null for any other
     * invoice. Emails, the payment note and the payment description name it in place of the month.
     */
    fun feriasEditionName(): String? =
        lineItems.takeIf { lines -> lines.isNotEmpty() && lines.all { it.type == LineItemType.FERIAS_DESPORTIVAS } }
            ?.firstNotNullOfOrNull { it.feriasDesportivasEnrollment?.edition?.name }
}

enum class InvoiceStatus {
    DRAFT, SENT, PAID, OVERDUE, CANCELLED, SUSPENDED
}
