package pt.adcca.service

import java.time.Instant
import java.time.format.DateTimeFormatter
import org.springframework.beans.factory.annotation.Value
import org.springframework.stereotype.Service
import pt.adcca.config.AssociationProperties
import pt.adcca.config.BusinessTime
import pt.adcca.model.Invoice
import pt.adcca.service.PdfTemplateSupport.esc
import pt.adcca.service.PdfTemplateSupport.money
import pt.adcca.service.PdfTemplateSupport.withParties

/**
 * Renders a legal-style PDF receipt (Recibo) from a classpath HTML/CSS template using Flying
 * Saucer (OpenPDF backend). The template mirrors the association's reference
 * receipt layout; this service fills its `{{placeholders}}` and rasterizes to a PDF byte array.
 *
 * The crest logo is resolved server-side from the classpath and embedded as a data URI so the
 * renderer never performs a network/relative-path lookup. Portuguese accents are covered by the
 * built-in Helvetica (Cp1252) font OpenPDF ships with.
 */
@Service
class ReceiptPdfService(
    private val association: AssociationProperties,
    @Value($$"${app.receipt.observations:Documento processado pela Associação Desportiva Colégio Caldinhas.}")
    private val observations: String,
) {

    private val dateFormatter = DateTimeFormatter.ofPattern("dd/MM/yyyy").withZone(BusinessTime.ZONE_ID)

    private val template: String by lazy { PdfTemplateSupport.loadTemplate(TEMPLATE_PATH) }

    /**
     * Renders [invoice] (paid, with an allocated receipt number) into PDF bytes. The payer details
     * are taken from [invoice.parent]; monetary values are computed from the line items.
     */
    fun generate(invoice: Invoice): ByteArray = PdfTemplateSupport.renderPdf(fillTemplate(invoice))

    private fun fillTemplate(invoice: Invoice): String {
        val lineSum = PdfTemplateSupport.sumAmount(invoice.lineItems) { it.amount }
        val discountSum = PdfTemplateSupport.sumAmount(invoice.lineItems) { it.discount }
        val vatSum = PdfTemplateSupport.sumAmount(invoice.lineItems, PdfTemplateSupport::lineVat)

        return template
            .replace("{{receipt_number}}", esc(invoice.receiptNumber ?: ""))
            .withParties(association, invoice.parent)
            .replace("{{issue_date}}", esc(dateFormatter.format(invoice.paidAt ?: Instant.now())))
            .replace("{{payment_date}}", esc(invoice.paidAt?.let { dateFormatter.format(it) } ?: "—"))
            .replace("{{reference}}", esc(invoice.receiptNumber ?: invoice.id.toString()))
            .replace("{{line_items_rows}}", PdfTemplateSupport.lineItemRows(invoice.lineItems))
            .replace("{{observations}}", esc(observations))
            .replace("{{sum_amount}}", money(lineSum))
            .replace("{{discount_amount}}", money(discountSum))
            .replace("{{vat_amount}}", money(vatSum))
            .replace("{{total_amount}}", money(lineSum.subtract(discountSum).add(vatSum)))
    }

    private companion object {
        const val TEMPLATE_PATH = "receipt/receipt-template.html"
    }
}
