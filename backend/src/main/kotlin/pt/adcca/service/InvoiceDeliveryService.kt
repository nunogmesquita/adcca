package pt.adcca.service

import java.time.Clock
import java.time.Instant
import java.time.LocalDate
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.config.BusinessTime
import pt.adcca.model.Invoice
import pt.adcca.model.InvoiceStatus
import pt.adcca.repository.InvoiceRepository

/**
 * Delivers a generated invoice to the parent: issues the Multibanco reference and MB WAY link, emails them, and
 * marks the invoice SENT. Shared by the monthly batch ([InvoiceScheduler]) and the off-cycle
 * catch-up path so both deliver invoices identically.
 */
@Service
class InvoiceDeliveryService(
    private val paymentNoticeService: PaymentNoticeService,
    private val emailService: EmailService,
    private val invoiceRepository: InvoiceRepository,
    private val receiptNumberService: ReceiptNumberService,
    private val receiptPdfService: ReceiptPdfService,
    private val settingsService: SettingsService,
    private val clock: Clock = Clock.system(BusinessTime.ZONE_ID),
) {

    private val log = LoggerFactory.getLogger(InvoiceDeliveryService::class.java)

    /**
     * Sets the due date (Vencimento; [dueDate], or the usual days from today) and payment note
     * number, issues the payment instruments, sends the payment email, and persists the invoice as
     * SENT. A missing instrument is tolerated (the email is still sent), matching the batch behavior.
     */
    @Transactional
    fun deliver(invoice: Invoice, dueDate: LocalDate? = null): Invoice {
        if (invoice.netAmount.signum() == 0) return settleByCredit(invoice)
        // The due date comes first: the payment instruments stay valid until it plus the grace period.
        invoice.dueDate = dueDate
            ?: LocalDate.now(clock).plusDays(settingsService.getSettings().paymentDueDays.toLong())
        paymentNoticeService.sendPaymentEmail(invoice)
        invoice.status = InvoiceStatus.SENT
        invoice.sentAt = clock.instant()
        return invoiceRepository.save(invoice)
    }

    /**
     * [deliver] for an invoice made in an earlier transaction: it is re-read here, so the payment
     * email can load its (lazy) parent and lines instead of failing on a detached entity.
     */
    @Transactional
    fun deliverById(invoiceId: java.util.UUID): Invoice = deliver(invoiceRepository.findById(invoiceId).orElseThrow())

    /**
     * Like [deliver] but without the payment email, for a caller that tells the parent itself (the
     * Férias booking email): due date, note number and payment instruments, and the invoice SENT.
     */
    @Transactional
    fun issue(invoice: Invoice, dueDate: LocalDate? = null): PaymentNotice {
        // The due date comes first: the payment instruments stay valid until it plus the grace period.
        invoice.dueDate = dueDate
            ?: LocalDate.now(clock).plusDays(settingsService.getSettings().paymentDueDays.toLong())
        val notice = paymentNoticeService.prepare(invoice)
        invoice.status = InvoiceStatus.SENT
        invoice.sentAt = clock.instant()
        invoiceRepository.save(invoice)
        return notice
    }

    /**
     * Parent credit covers the whole invoice: nothing to pay, so it is marked PAID with a receipt
     * number (a paid invoice always has one) and the parent gets the receipt instead of a payment
     * request with an empty link.
     */
    private fun settleByCredit(invoice: Invoice): Invoice {
        invoice.status = InvoiceStatus.PAID
        invoice.paidAt = Instant.now()
        receiptNumberService.assign(invoice)
        EquipmentOrderBilling.markPaid(invoice)
        val saved = invoiceRepository.save(invoice)
        sendReceipt(saved)
        return saved
    }

    /**
     * Sends the payment receipt, preferring the PDF version. If the PDF can't be produced the plain
     * receipt is sent instead so the parent is still notified; a failure here is logged, never
     * propagated, because it must not undo the payment.
     */
    fun sendReceipt(invoice: Invoice) {
        val receiptNumber = invoice.receiptNumber
        if (receiptNumber == null) {
            log.warn("Invoice {} has no receipt number; sending plain receipt email", invoice.id)
            emailService.sendReceiptEmail(invoice, invoice.parent)
            return
        }
        try {
            val pdf = receiptPdfService.generate(invoice)
            emailService.sendReceiptEmailWithPdf(invoice, invoice.parent, pdf, receiptNumber)
        } catch (@Suppress("TooGenericExceptionCaught") e: Exception) {
            log.error(
                "Failed to generate PDF receipt for invoice {}; falling back to plain receipt: {}",
                invoice.id,
                e.message,
                e,
            )
            emailService.sendReceiptEmail(invoice, invoice.parent)
        }
    }
}
