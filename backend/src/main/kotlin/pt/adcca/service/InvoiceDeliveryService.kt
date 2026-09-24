package pt.adcca.service

import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.model.Invoice
import pt.adcca.model.InvoiceStatus
import pt.adcca.repository.InvoiceRepository
import java.time.Instant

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
) {

    /**
     * Creates the pay link, sends the payment email, and persists the invoice as SENT. A missing
     * pay link is tolerated (email is still sent with an empty link), matching the batch behavior.
     */
    @Transactional
    fun deliver(invoice: Invoice): Invoice {
        val payLink = ifthenpayService.createPayByLink(invoice)
        if (payLink != null) {
            invoice.payLinkUrl = payLink
        }
        emailService.sendPaymentEmail(invoice, invoice.parent, payLink ?: "")
        invoice.status = InvoiceStatus.SENT
        invoice.sentAt = Instant.now()
        return invoiceRepository.save(invoice)
    }
}
