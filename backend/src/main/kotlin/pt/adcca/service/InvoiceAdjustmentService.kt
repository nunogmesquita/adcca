package pt.adcca.service

import java.math.BigDecimal
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.InvoiceAdjustment
import pt.adcca.controller.dto.InvoiceAdjustmentAction
import pt.adcca.controller.dto.InvoiceAdjustmentResult
import pt.adcca.error.BadRequestException
import pt.adcca.error.ConflictException
import pt.adcca.error.Messages
import pt.adcca.model.Enrollment
import pt.adcca.model.Invoice
import pt.adcca.model.InvoiceLineItem
import pt.adcca.model.InvoiceStatus
import pt.adcca.repository.InvoiceLineItemRepository
import pt.adcca.repository.InvoiceRepository

/**
 * Applies the admin's per-invoice decision when an enrollment that has already been billed is
 * cancelled.
 *
 * Non-paid invoices (DRAFT / SENT / OVERDUE) are adjusted at the line-item level:
 *  - KEEP        leave unchanged
 *  - DISABLE     remove the enrollment's line items, recompute gross/net
 *  - CHANGE_VALUE set a new total on the enrollment's line items, recompute gross/net
 * An invoice that DISABLE / CHANGE_VALUE leaves with nothing to pay is cancelled.
 *
 * PAID invoices are never mutated (history is preserved):
 *  - KEEP        leave unchanged
 *  - CREDIT      issue a ParentCredit for the requested reduction
 */
@Service
class InvoiceAdjustmentService(
    private val invoiceRepository: InvoiceRepository,
    private val invoiceLineItemRepository: InvoiceLineItemRepository,
    private val parentCreditService: ParentCreditService,
    private val paymentInstrumentService: PaymentInstrumentService,
    private val invoiceCancellationService: InvoiceCancellationService,
) {

    private val log = LoggerFactory.getLogger(InvoiceAdjustmentService::class.java)

    /**
     * Applies [adjustments] to the invoices carrying [enrollment]'s charges. Any invoice not named
     * in [adjustments] is left unchanged. Must be called within the cancellation transaction.
     */
    @Transactional
    fun applyForCancelledEnrollment(
        enrollment: Enrollment,
        adjustments: List<InvoiceAdjustment>,
    ): List<InvoiceAdjustmentResult> {
        if (adjustments.isEmpty()) return emptyList()
        // One decision per invoice: the same invoice twice would credit or change it twice.
        if (adjustments.map { it.invoiceId }.toSet().size != adjustments.size) {
            throw BadRequestException(Messages.INVOICE_ADJUSTMENT_DUPLICATE)
        }

        val invoicesById = invoiceLineItemRepository.findInvoicesForEnrollment(enrollment.id!!)
            .associateBy { it.id }

        return adjustments.map { adjustment ->
            val invoice = invoicesById[adjustment.invoiceId]
                ?: throw BadRequestException(Messages.INVOICE_NOT_FOR_ENROLLMENT.format(adjustment.invoiceId))
            applyOne(enrollment, invoice, adjustment)
        }
    }

    /**
     * Takes [lines], the charges of a place that is being deleted, off their invoices.
     *
     * A paid line refuses the whole deletion (the place has to be cancelled instead, so the money is
     * accounted for). On an unpaid invoice the lines are removed and the totals recomputed as for
     * DISABLE, and an invoice left with nothing to pay is cancelled. On an already cancelled
     * invoice the lines are kept for the record but let go of the place.
     */
    @Transactional
    fun removeChargesBeforeDeletion(
        lines: List<InvoiceLineItem>,
        paidMessage: String = Messages.ENROLLMENT_PAID_CANCEL_FIRST,
    ) {
        if (lines.isEmpty()) return
        val byInvoice = lines.groupBy { it.invoice }
        if (byInvoice.keys.any { it.status == InvoiceStatus.PAID }) {
            throw ConflictException(paidMessage)
        }
        byInvoice.forEach { (invoice, owned) ->
            if (invoice.status == InvoiceStatus.CANCELLED) {
                owned.forEach {
                    it.enrollment = null
                    it.coloniasEnrollment = null
                    it.feriasDesportivasEnrollment = null
                    it.equipmentOrder = null
                }
                invoiceLineItemRepository.saveAll(owned)
                return@forEach
            }
            // Same persistence context, so the lines found by the caller are the invoice's own instances.
            invoice.lineItems.removeAll(owned.toSet())
            recompute(invoice)
            expirePaymentLink(invoice)
            invoiceRepository.saveAndFlush(invoice)
            if (invoice.grossAmount.signum() == 0) invoiceCancellationService.cancel(invoice.id!!)
        }
        invoiceLineItemRepository.flush()
    }

    private fun applyOne(
        enrollment: Enrollment,
        invoice: Invoice,
        adjustment: InvoiceAdjustment,
    ): InvoiceAdjustmentResult {
        return when (invoice.status) {
            InvoiceStatus.PAID -> applyPaid(enrollment, invoice, adjustment)
            // A cancelled invoice is closed: nothing is owed on it and its credit was restored.
            InvoiceStatus.CANCELLED -> if (adjustment.action == InvoiceAdjustmentAction.KEEP) {
                result(invoice, adjustment.action, creditIssued = null)
            } else {
                throw BadRequestException(Messages.INVOICE_ADJUSTMENT_INVALID_FOR_CANCELLED)
            }
            else -> applyUnpaid(enrollment, invoice, adjustment)
        }
    }

    private fun applyPaid(
        enrollment: Enrollment,
        invoice: Invoice,
        adjustment: InvoiceAdjustment,
    ): InvoiceAdjustmentResult {
        return when (adjustment.action) {
            InvoiceAdjustmentAction.KEEP -> result(invoice, adjustment.action, creditIssued = null)
            InvoiceAdjustmentAction.CREDIT -> {
                val amount = adjustment.amount
                    ?: throw BadRequestException(Messages.INVOICE_ADJUSTMENT_AMOUNT_REQUIRED)
                // At most what this enrollment was billed on the invoice.
                val billed = invoice.lineItems.filter { it.enrollment?.id == enrollment.id }.sumOf { it.netAmount }
                if (amount <= BigDecimal.ZERO || amount > billed) {
                    throw BadRequestException(Messages.INVOICE_CREDIT_OUT_OF_RANGE.format(billed.toPlainString()))
                }
                val credit = parentCreditService.addCredit(
                    parentId = invoice.parent.id!!,
                    amount = amount,
                    reason = "Crédito por cancelamento (fatura ${invoice.referenceMonth})",
                )
                // Link the credit to the invoice it compensates for audit purposes.
                credit.appliedInvoice = invoice
                log.info("Issued credit {} for cancelled enrollment on paid invoice {}", amount, invoice.id)
                result(invoice, adjustment.action, creditIssued = amount)
            }
            else -> throw BadRequestException(Messages.INVOICE_ADJUSTMENT_INVALID_FOR_PAID)
        }
    }

    private fun applyUnpaid(
        enrollment: Enrollment,
        invoice: Invoice,
        adjustment: InvoiceAdjustment,
    ): InvoiceAdjustmentResult {
        when (adjustment.action) {
            InvoiceAdjustmentAction.KEEP -> return result(invoice, adjustment.action, creditIssued = null)

            InvoiceAdjustmentAction.DISABLE -> {
                invoice.lineItems.removeAll { it.enrollment?.id == enrollment.id }
                recompute(invoice)
            }

            InvoiceAdjustmentAction.CHANGE_VALUE -> {
                val newAmount = adjustment.amount
                    ?: throw BadRequestException(Messages.INVOICE_ADJUSTMENT_AMOUNT_REQUIRED)
                if (newAmount < BigDecimal.ZERO) {
                    throw BadRequestException(Messages.VALUE_POSITIVE)
                }
                val items = invoice.lineItems.filter { it.enrollment?.id == enrollment.id }
                if (items.isEmpty()) {
                    throw BadRequestException(Messages.INVOICE_NOT_FOR_ENROLLMENT.format(invoice.id))
                }
                // Put the whole new amount on the first item, zero the rest, so the enrollment's
                // total on this invoice becomes exactly newAmount.
                items.forEachIndexed { index, item ->
                    item.amount = if (index == 0) newAmount else BigDecimal.ZERO
                    item.discount = BigDecimal.ZERO
                }
                recompute(invoice)
            }

            InvoiceAdjustmentAction.CREDIT ->
                throw BadRequestException(Messages.INVOICE_ADJUSTMENT_INVALID_FOR_UNPAID)
        }

        expirePaymentLink(invoice)
        invoiceRepository.save(invoice)
        if (invoice.grossAmount.signum() == 0) invoiceCancellationService.cancel(invoice.id!!)
        return result(invoice, adjustment.action, creditIssued = null)
    }

    /**
     * An instrument is issued for one amount and the webhook checks that amount, so ones issued
     * before the invoice changed are superseded. The next (re)send or reminder issues new ones.
     */
    private fun expirePaymentLink(invoice: Invoice) {
        invoice.payLinkUrl = null
        paymentInstrumentService.supersedePending(invoice)
    }

    /**
     * Recomputes gross/net from the current line items. Credit already applied stays on the invoice
     * up to the new gross; any excess goes back to the parent's balance instead of being lost.
     */
    private fun recompute(invoice: Invoice) {
        val gross = invoice.lineItems.sumOf { it.netAmount }
        val excessCredit = invoice.creditApplied.subtract(gross)
        if (excessCredit > BigDecimal.ZERO) {
            // Back to the credits that paid it, so a later cancel of this invoice cannot restore them again.
            parentCreditService.releaseFromInvoice(
                invoice,
                excessCredit,
                "Crédito devolvido após ajuste da fatura ${invoice.referenceMonth}",
            )
            invoice.creditApplied = gross
        }
        invoice.grossAmount = gross
        invoice.netAmount = gross.subtract(invoice.creditApplied).max(BigDecimal.ZERO)
    }

    private fun result(invoice: Invoice, action: InvoiceAdjustmentAction, creditIssued: BigDecimal?) =
        InvoiceAdjustmentResult(
            invoiceId = invoice.id.toString(),
            action = action.name,
            newNetAmount = invoice.netAmount.toPlainString(),
            creditIssued = creditIssued?.toPlainString(),
        )
}
