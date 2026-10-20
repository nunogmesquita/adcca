package pt.adcca.service

import java.math.BigDecimal
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import org.springframework.beans.factory.annotation.Value
import org.springframework.stereotype.Service
import pt.adcca.config.BusinessTime
import pt.adcca.model.Invoice
import pt.adcca.model.Parent
import pt.adcca.service.ReceiptPdfService.Companion.TEMPLATE_PATH

/**
 * Renders a legal-style PDF receipt (Recibo) from a classpath HTML/CSS template using Flying
 * Saucer (OpenPDF backend). The template [TEMPLATE_PATH] mirrors the association's reference
 * receipt layout; this service fills its `{{placeholders}}` and rasterizes to a PDF byte array.
 *
 * The crest logo is resolved server-side from the classpath and embedded as a data URI so the
 * renderer never performs a network/relative-path lookup. Portuguese accents are covered by the
 * built-in Helvetica (Cp1252) font OpenPDF ships with.
 */
@Service
class ReceiptPdfService(
    @Value($$"${app.receipt.assoc-address:Rua do Instituto Nun'Alvres, Caldas da Saúde, 4780-035, Areias}")
    private val assocAddress: String,
    @Value($$"${app.receipt.assoc-nif:509848206}")
    private val assocNif: String,
    @Value($$"${app.receipt.assoc-email:info@adcca.pt}")
    private val assocEmail: String,
    @Value($$"${app.receipt.assoc-phone:}")
    private val assocPhone: String,
    @Value($$"${app.receipt.assoc-website:www.adcca.pt}")
    private val assocWebsite: String,
    @Value($$"${app.receipt.observations:Documento processado pela Associação Desportiva Colégio Caldinhas.}")
    private val observations: String,
) {

    private val dateFormatter = DateTimeFormatter.ofPattern("dd/MM/yyyy").withZone(LISBON)

    private val template: String by lazy { PdfTemplateSupport.loadTemplate(TEMPLATE_PATH) }

    private val logoDataUri: String by lazy { PdfTemplateSupport.logoDataUri(LOGO_PATH) }

    /**
     * Renders [invoice] (paid, with an allocated receipt number) into PDF bytes. The payer details
     * are taken from [invoice.parent]; monetary values are computed from the line items.
     */
    fun generate(invoice: Invoice): ByteArray {
        val parent = invoice.parent
        val html = fillTemplate(invoice, parent)

        return PdfTemplateSupport.renderPdf(html)
    }

    private fun fillTemplate(invoice: Invoice, parent: Parent): String {
        val lineSum = PdfTemplateSupport.sumAmount(invoice.lineItems) { it.amount }
        val discountSum = PdfTemplateSupport.sumAmount(invoice.lineItems) { it.discount }
        val vatSum = PdfTemplateSupport.sumAmount(invoice.lineItems, PdfTemplateSupport::lineVat)

        return template
            .replace("{{receipt_number}}", esc(invoice.receiptNumber ?: ""))
            .replace("{{logo_src}}", logoDataUri)
            .replace("{{assoc_address}}", esc(assocAddress))
            .replace("{{assoc_nif}}", esc(assocNif))
            .replace("{{assoc_email}}", esc(assocEmail))
            .replace("{{assoc_phone}}", esc(assocPhone))
            .replace("{{assoc_website}}", esc(assocWebsite))
            .replace("{{payer_name}}", esc(parent.name))
            .replace("{{payer_address}}", esc(parent.address ?: ""))
            .replace("{{payer_postal_city}}", esc(listOfNotNull(parent.postalCode, parent.city).joinToString(" ")))
            .replace("{{payer_nif}}", esc(parent.nif ?: "—"))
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

    private fun esc(value: String) = PdfTemplateSupport.esc(value)

    private fun money(value: BigDecimal) = PdfTemplateSupport.money(value)

    companion object {
        private const val TEMPLATE_PATH = "receipt/receipt-template.html"
        private const val LOGO_PATH = "receipt/logo-adcca.png"
        private val LISBON: ZoneId = BusinessTime.ZONE_ID
    }
}
