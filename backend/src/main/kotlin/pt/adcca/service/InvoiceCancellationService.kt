package pt.adcca.service

import java.util.UUID
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Invoice
import pt.adcca.model.InvoiceStatus
import pt.adcca.repository.InvoiceRepository

/**
 * Cancels/voids non-paid invoices. A DRAFT / SENT / OVERDUE invoice becomes CANCELLED; any parent
 * credit that had been applied to it is restored, and the parent is notified (once per action, see
 * [CancelledInvoiceNotices]). PAID invoices are
 * rejected here — reversing a settled payment is a separate refund flow, out of scope.
 */
@Service
class InvoiceCancellationService(
    private val invoiceRepository: InvoiceRepository,
    private val parentCreditService: ParentCreditService,
    private val cancelledInvoiceNotices: CancelledInvoiceNotices,
    private val paymentInstrumentService: PaymentInstrumentService,
) {

    private val log = LoggerFactory.getLogger(InvoiceCancellationService::class.java)

    /**
     * Cancels the invoice [id], restoring applied credit and, unless [notify] is false (the caller
     * tells the parent itself), notifying the parent.
     */
    @Transactional
    fun cancel(id: UUID, notify: Boolean = true): Invoice {
        val invoice = invoiceRepository.findById(id)
            .orElseThrow { NotFoundException(Messages.INVOICE_NOT_FOUND.format(id)) }

        if (invoice.status == InvoiceStatus.PAID) {
            throw BadRequestException(Messages.INVOICE_CANNOT_CANCEL_PAID)
        }
        if (invoice.status == InvoiceStatus.CANCELLED) {
            throw BadRequestException(Messages.INVOICE_ALREADY_CANCELLED)
        }

        val restored = parentCreditService.restoreForInvoice(invoice)
        invoice.status = InvoiceStatus.CANCELLED
        EquipmentOrderBilling.release(invoice)
        invoiceRepository.save(invoice)
        // ifthenpay cannot cancel a reference; a late payment on it becomes parent credit.
        paymentInstrumentService.supersedePending(invoice)
        log.info("Invoice {} cancelled; restored {} credit", id, restored)

        if (notify) cancelledInvoiceNotices.cancelled(invoice)
        return invoice
    }
}
