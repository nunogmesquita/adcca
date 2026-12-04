package pt.adcca.service

import java.time.Clock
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

/** An invoice the club was paid for outside ifthenpay (cash, a transfer), recorded by the admin. */
@Service
class ManualPaymentService(
    private val invoiceRepository: InvoiceRepository,
    private val receiptNumberService: ReceiptNumberService,
    private val paymentInstrumentService: PaymentInstrumentService,
    private val invoiceDeliveryService: InvoiceDeliveryService,
    private val clock: Clock,
) {

    private val log = LoggerFactory.getLogger(ManualPaymentService::class.java)

    /** Marks a SENT / OVERDUE invoice PAID now and sends its receipt, as an online payment does. */
    @Transactional
    fun markPaid(id: UUID): Invoice {
        // Locked, so an online payment arriving meanwhile sees it paid and becomes parent credit.
        val invoice = invoiceRepository.findByIdForUpdate(id)
            ?: throw NotFoundException(Messages.INVOICE_NOT_FOUND.format(id))
        if (invoice.status != InvoiceStatus.SENT && invoice.status != InvoiceStatus.OVERDUE) {
            throw BadRequestException(Messages.INVOICE_NOT_AWAITING_PAYMENT)
        }

        invoice.status = InvoiceStatus.PAID
        invoice.paidAt = clock.instant()
        // Same transaction as the PAID transition: never a paid invoice without a receipt number.
        receiptNumberService.assign(invoice)
        EquipmentOrderBilling.markPaid(invoice)
        paymentInstrumentService.supersedePending(invoice)
        invoiceRepository.save(invoice)
        log.info("Invoice {} marked paid by the club", id)

        invoiceDeliveryService.sendReceipt(invoice)
        return invoice
    }
}
