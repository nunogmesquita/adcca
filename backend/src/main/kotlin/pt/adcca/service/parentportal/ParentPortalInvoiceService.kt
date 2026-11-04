package pt.adcca.service.parentportal

import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.PortalInvoiceDetail
import pt.adcca.controller.dto.PortalInvoiceLine
import pt.adcca.controller.dto.PortalInvoiceSummary
import pt.adcca.controller.dto.PortalMbway
import pt.adcca.controller.dto.PortalMultibanco
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Invoice
import pt.adcca.model.Parent
import pt.adcca.model.InvoiceStatus
import pt.adcca.repository.InvoiceRepository
import pt.adcca.service.PaymentInstrumentService
import pt.adcca.service.PaymentInstruments
import pt.adcca.service.PaymentNotePdfService
import pt.adcca.service.ReceiptPdfService

/**
 * A family's invoices as the portal shows them: drafts stay hidden (the club is still preparing
 * them), unpaid ones carry the same Multibanco reference and MB WAY link the payment email has, and
 * paid ones offer the receipt.
 */
@Service
class ParentPortalInvoiceService(
    private val invoiceRepository: InvoiceRepository,
    private val paymentInstrumentService: PaymentInstrumentService,
    private val paymentNotePdfService: PaymentNotePdfService,
    private val receiptPdfService: ReceiptPdfService,
) {

    /** Invoices of [parent], newest first, optionally only those of [season] ("2026/2027"). */
    @Transactional(readOnly = true)
    fun list(parent: Parent, season: String?): List<PortalInvoiceSummary> =
        visible(parent)
            .map { it.toSummary() }
            .filter { season == null || it.season == season }
            .sortedWith(
                compareByDescending<PortalInvoiceSummary> { it.referenceMonth }.thenByDescending { it.offCycle },
            )

    /** One invoice; an unpaid one gets live payment instruments, renewed if they expired. */
    @Transactional
    fun detail(parent: Parent, invoiceId: UUID): PortalInvoiceDetail {
        val invoice = own(parent, invoiceId)
        val instruments = if (invoice.status in PAYABLE) {
            paymentInstrumentService.ensureLivePair(invoice)
        } else {
            PaymentInstruments(null, null)
        }
        return PortalInvoiceDetail(
            summary = invoice.toSummary(),
            grossAmount = invoice.grossAmount,
            creditApplied = invoice.creditApplied,
            lineItems = invoice.lineItems.map { PortalInvoiceLine(it.description, it.netAmount, it.type.name) },
            multibanco = instruments.multibanco?.let {
                PortalMultibanco(it.entity, it.reference, it.amount, it.expiresAt)
            },
            mbway = instruments.mbwayLink?.payLinkUrl?.let { PortalMbway(it, instruments.mbwayLink.expiresAt) },
            hasPaymentNote = invoice.hasPaymentNote(),
        )
    }

    @Transactional
    fun paymentNotePdf(parent: Parent, invoiceId: UUID): Pair<Invoice, ByteArray> {
        val invoice = own(parent, invoiceId)
        if (!invoice.hasPaymentNote()) throw BadRequestException(Messages.PARENT_PORTAL_NO_PAYMENT_NOTE)
        val instruments = if (invoice.status in PAYABLE) {
            paymentInstrumentService.ensureLivePair(invoice)
        } else {
            PaymentInstruments(null, null)
        }
        return invoice to paymentNotePdfService.generate(invoice, instruments)
    }

    @Transactional(readOnly = true)
    fun receiptPdf(parent: Parent, invoiceId: UUID): Pair<Invoice, ByteArray> {
        val invoice = own(parent, invoiceId)
        if (invoice.status != InvoiceStatus.PAID || invoice.receiptNumber == null) {
            throw BadRequestException(Messages.PARENT_PORTAL_NO_RECEIPT)
        }
        return invoice to receiptPdfService.generate(invoice)
    }

    private fun visible(parent: Parent): List<Invoice> =
        invoiceRepository.findByParentId(parent.id!!).filter { it.status != InvoiceStatus.DRAFT }

    private fun own(parent: Parent, invoiceId: UUID): Invoice =
        visible(parent).firstOrNull { it.id == invoiceId }
            ?: throw NotFoundException(Messages.PARENT_PORTAL_INVOICE_NOT_FOUND)

    private fun Invoice.hasPaymentNote() = paymentNoteNumber != null && status != InvoiceStatus.CANCELLED

    private fun Invoice.toSummary() = PortalInvoiceSummary(
        id = id!!,
        referenceMonth = referenceMonth,
        season = seasonOf(referenceMonth),
        offCycle = offCycle,
        netAmount = netAmount,
        status = status.name,
        dueDate = dueDate,
        paidAt = paidAt,
        hasReceipt = status == InvoiceStatus.PAID && receiptNumber != null,
    )

    companion object {
        private val PAYABLE = setOf(InvoiceStatus.SENT, InvoiceStatus.OVERDUE)
        private const val SEPTEMBER = 9

        /**
         * The season a billing month ("2026-11") belongs to: September opens a season, so
         * "2026-11" is "2026/2027" and "2027-07" still is, like [pt.adcca.service.SeasonDateWindow].
         */
        fun seasonOf(referenceMonth: String): String {
            val month = java.time.YearMonth.parse(referenceMonth)
            val first = if (month.monthValue >= SEPTEMBER) month.year else month.year - 1
            return "$first/${first + 1}"
        }
    }
}
