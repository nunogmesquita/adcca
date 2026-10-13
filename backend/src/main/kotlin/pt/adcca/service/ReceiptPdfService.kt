package pt.adcca.service

import java.io.ByteArrayOutputStream
import java.math.BigDecimal
import java.math.RoundingMode
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import org.slf4j.LoggerFactory
import org.springframework.beans.factory.annotation.Value
import org.springframework.core.io.ClassPathResource
import org.springframework.stereotype.Service
import org.xhtmlrenderer.pdf.ITextRenderer
import pt.adcca.config.BusinessTime
import pt.adcca.model.Invoice
import pt.adcca.model.InvoiceLineItem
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
    @Value($$"${app.receipt.assoc-address:Rua de Caldinhas, 4780 Santo Tirso}")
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

    private val log = LoggerFactory.getLogger(ReceiptPdfService::class.java)

    private val dateFormatter = DateTimeFormatter.ofPattern("dd/MM/yyyy").withZone(LISBON)

    private val template: String by lazy {
        ClassPathResource(
            TEMPLATE_PATH,
        ).inputStream.use { it.readBytes().decodeToString() }
    }

    private val logoDataUri: String by lazy { buildLogoDataUri() }

    /**
     * Renders [invoice] (paid, with an allocated receipt number) into PDF bytes. The payer details
     * are taken from [invoice.parent]; monetary values are computed from the line items.
     */
    fun generate(invoice: Invoice): ByteArray {
        val parent = invoice.parent
        val html = fillTemplate(invoice, parent)

        val renderer = ITextRenderer()
        renderer.setDocumentFromString(html)
        renderer.layout()
        return ByteArrayOutputStream().use { out ->
            renderer.createPDF(out)
            out.toByteArray()
        }
    }

    private fun fillTemplate(invoice: Invoice, parent: Parent): String {
        val lineSum = invoice.lineItems.sumAmount { it.amount }
        val discountSum = invoice.lineItems.sumAmount { it.discount }
        val vatSum = invoice.lineItems.sumAmount { computeLineVat(it) }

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
            .replace("{{line_items_rows}}", buildRows(invoice.lineItems))
            .replace("{{observations}}", esc(observations))
            .replace("{{sum_amount}}", money(lineSum))
            .replace("{{discount_amount}}", money(discountSum))
            .replace("{{vat_amount}}", money(vatSum))
            .replace("{{total_amount}}", money(lineSum.subtract(discountSum).add(vatSum)))
    }

    private fun buildRows(lineItems: List<InvoiceLineItem>): String =
        lineItems.joinToString("") { item ->
            "<tr>" +
                "<td>${esc(item.type.receiptCode)}</td>" +
                "<td>${esc(item.description)}</td>" +
                "<td class=\"num\">1</td>" +
                "<td class=\"num\">${money(item.amount)} &#8364;</td>" +
                "<td class=\"num\">${item.vatRate.stripTrailingZeros().toPlainString()}%</td>" +
                "<td class=\"num\">${money(item.discount)} &#8364;</td>" +
                "</tr>"
        }

    private fun computeLineVat(item: InvoiceLineItem): BigDecimal {
        val base = item.amount.subtract(item.discount)
        return base.multiply(item.vatRate).divide(ONE_HUNDRED, 2, RoundingMode.HALF_UP)
    }

    private fun List<InvoiceLineItem>.sumAmount(selector: (InvoiceLineItem) -> BigDecimal): BigDecimal =
        this.fold(BigDecimal.ZERO) { acc, item -> acc.add(selector(item)) }

    private fun money(value: BigDecimal): String = value.setScale(2, RoundingMode.HALF_UP).toPlainString()

    private fun buildLogoDataUri(): String {
        return try {
            val bytes = ClassPathResource(LOGO_PATH).inputStream.use { it.readBytes() }
            "data:image/png;base64,${java.util.Base64.getEncoder().encodeToString(bytes)}"
        } catch (@Suppress("TooGenericExceptionCaught") e: Exception) {
            log.warn("Receipt crest logo not found at {}: {}", LOGO_PATH, e.message)
            ""
        }
    }

    /** Minimal XML/HTML escaping for values interpolated into the XHTML template. */
    private fun esc(value: String): String = value
        .replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
        .replace("\"", "&quot;")

    companion object {
        private const val TEMPLATE_PATH = "receipt/receipt-template.html"
        private const val LOGO_PATH = "receipt/logo-adcca.png"
        private val ONE_HUNDRED = BigDecimal(100)
        private val LISBON: ZoneId = BusinessTime.ZONE_ID
    }
}
