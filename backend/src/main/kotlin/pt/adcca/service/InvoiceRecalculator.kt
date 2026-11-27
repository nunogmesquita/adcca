package pt.adcca.service

import java.math.BigDecimal
import org.springframework.stereotype.Component
import pt.adcca.model.Invoice

/** Keeps an unpaid invoice's totals and payment instruments in step with its lines after they change. */
@Component
class InvoiceRecalculator(
    private val parentCreditService: ParentCreditService,
    private val paymentInstrumentService: PaymentInstrumentService,
) {

    /**
     * Recomputes gross/net from the current line items. Credit already applied stays on the invoice
     * up to the new gross; any excess goes back to the parent's balance instead of being lost.
     */
    fun recompute(invoice: Invoice) {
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

    /**
     * An instrument is issued for one amount and the webhook checks that amount, so ones issued
     * before the invoice changed are superseded. The next (re)send or reminder issues new ones.
     */
    fun expirePaymentLink(invoice: Invoice) {
        invoice.payLinkUrl = null
        paymentInstrumentService.supersedePending(invoice)
    }
}
