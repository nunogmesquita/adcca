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
import pt.adcca.model.InvoiceLineItem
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
 *
 * A co-guardian also sees the main guardian's invoices that bill a child they co-guard, cut down to
 * that child's lines. They may pay it (the reference pays the whole invoice, which the portal says),
 * but get no payment note or receipt: both carry the main guardian's name, NIF and address.
 */
@Service
class ParentPortalInvoiceService(
    private val invoiceRepository: InvoiceRepository,
    private val auth: ParentPortalAuth,
    private val paymentInstrumentService: PaymentInstrumentService,
    private val paymentNotePdfService: PaymentNotePdfService,
    private val receiptPdfService: ReceiptPdfService,
) {

    /** Invoices of [parent], newest first, optionally only those of [season] ("2026/2027"). */
    @Transactional(readOnly = true)
    fun list(parent: Parent, season: String?): List<PortalInvoiceSummary> =
        (visible(parent).map { it.toSummary() } + coGuarded(parent).map { (inv, lines) -> inv.toSummary(lines) })
            .filter { season == null || it.season == season }
            .sortedWith(
                compareByDescending<PortalInvoiceSummary> { it.referenceMonth }.thenByDescending { it.offCycle },
            )

    /** One invoice; an unpaid one gets live payment instruments, renewed if they expired. */
    @Transactional
    fun detail(parent: Parent, invoiceId: UUID): PortalInvoiceDetail {
        val own = visible(parent).firstOrNull { it.id == invoiceId }
        val (invoice, lines) = if (own != null) {
            own to null
        } else {
            coGuarded(parent).firstOrNull { it.first.id == invoiceId }
                ?: throw NotFoundException(Messages.PARENT_PORTAL_INVOICE_NOT_FOUND)
        }
        val instruments = if (invoice.status in PAYABLE) {
            paymentInstrumentService.ensureLivePair(invoice)
        } else {
            PaymentInstruments(null, null)
        }
        return PortalInvoiceDetail(
            summary = invoice.toSummary(lines),
            grossAmount = lines?.sumOf { it.amount } ?: invoice.grossAmount,
            creditApplied = if (lines == null) invoice.creditApplied else java.math.BigDecimal.ZERO,
            lineItems = (lines ?: invoice.lineItems).map {
                PortalInvoiceLine(it.description, it.netAmount, it.type.name)
            },
            multibanco = instruments.multibanco?.let {
                PortalMultibanco(it.entity, it.reference, it.amount, it.expiresAt)
            },
            mbway = instruments.mbwayLink?.payLinkUrl?.let { PortalMbway(it, instruments.mbwayLink.expiresAt) },
            hasPaymentNote = lines == null && invoice.hasPaymentNote(),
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

    /**
     * The main guardians' invoices that bill a child [parent] only co-guards, each with just that
     * child's lines. Family-wide lines (credit) and other children's lines are left out.
     */
    private fun coGuarded(parent: Parent): List<Pair<Invoice, List<InvoiceLineItem>>> {
        val coIds = auth.coChildIds(parent)
        if (coIds.isEmpty()) return emptyList()
        val mains = auth.children(parent).filter { it.id in coIds }.map { it.parent }
            .filter { it.id != parent.id }.distinctBy { it.id }
        return mains.flatMap { visible(it) }.mapNotNull { invoice ->
            val lines = invoice.lineItems.filter { it.childId() in coIds }
            if (lines.isEmpty()) null else invoice to lines
        }
    }

    private fun InvoiceLineItem.childId(): UUID? =
        enrollment?.athlete?.id ?: equipmentOrder?.athlete?.id ?: feriasDesportivasEnrollment?.athlete?.id
            ?: coloniasEnrollment?.athlete?.id

    private fun own(parent: Parent, invoiceId: UUID): Invoice =
        visible(parent).firstOrNull { it.id == invoiceId }
            ?: throw NotFoundException(Messages.PARENT_PORTAL_INVOICE_NOT_FOUND)

    private fun Invoice.hasPaymentNote() = paymentNoteNumber != null && status != InvoiceStatus.CANCELLED

    /** [lines] set: a co-guardian's view, whose amount is their child's lines only. */
    private fun Invoice.toSummary(lines: List<InvoiceLineItem>? = null) = PortalInvoiceSummary(
        id = id!!,
        referenceMonth = referenceMonth,
        season = seasonOf(referenceMonth),
        offCycle = offCycle,
        netAmount = lines?.sumOf { it.netAmount } ?: netAmount,
        status = status.name,
        dueDate = dueDate,
        paidAt = paidAt,
        hasReceipt = lines == null && status == InvoiceStatus.PAID && receiptNumber != null,
        sharedView = lines != null,
        // What the payment reference charges, when it is more than the lines shown.
        invoiceTotal = if (lines != null && lines.size < lineItems.size) netAmount else null,
        feriasEdition = feriasEditionName(),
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
