package pt.adcca.service

import java.time.Instant
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.model.Invoice
import pt.adcca.model.InvoiceStatus
import pt.adcca.repository.InvoiceRepository

/**
 * Delivers a generated invoice to the parent: creates an ifthenpay Pay By Link, emails it, and
 * marks the invoice SENT. Shared by the monthly batch ([InvoiceScheduler]) and the off-cycle
 * catch-up path so both deliver invoices identically.
 */
@Service
class InvoiceDeliveryService(
    private val ifthenpayService: IfthenpayService,
    private val emailService: EmailService,
    private val invoiceRepository: InvoiceRepository,
    private val receiptNumberService: ReceiptNumberService,
    private val receiptPdfService: ReceiptPdfService,
) {

    private val log = LoggerFactory.getLogger(InvoiceDeliveryService::class.java)

    /**
     * Creates the pay link, sends the payment email, and persists the invoice as SENT. A missing
     * pay link is tolerated (email is still sent with an empty link), matching the batch behavior.
     */
    @Transactional
    fun deliver(invoice: Invoice): Invoice {
        if (invoice.netAmount.signum() == 0) return settleByCredit(invoice)
        val payLink = ifthenpayService.createPayByLink(invoice)
        if (payLink != null) {
            invoice.payLinkUrl = payLink
        }
        emailService.sendPaymentEmail(invoice, invoice.parent, payLink ?: "")
        invoice.status = InvoiceStatus.SENT
        invoice.sentAt = Instant.now()
        return invoiceRepository.save(invoice)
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
