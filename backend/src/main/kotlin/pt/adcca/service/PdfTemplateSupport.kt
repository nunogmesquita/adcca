package pt.adcca.service

import java.io.ByteArrayOutputStream
import java.math.BigDecimal
import java.math.RoundingMode
import java.util.Base64
import org.slf4j.LoggerFactory
import org.springframework.core.io.ClassPathResource
import org.xhtmlrenderer.pdf.ITextRenderer
import pt.adcca.config.AssociationProperties
import pt.adcca.model.InvoiceLineItem
import pt.adcca.model.Parent

/**
 * What every PDF shares: an XHTML template from the classpath with the association's crest, rendered by
 * Flying Saucer. The receipt and the payment note also share their layout.
 */
internal object PdfTemplateSupport {

    private val log = LoggerFactory.getLogger(PdfTemplateSupport::class.java)

    private const val CREST_PATH = "receipt/logo-adcca.png"
    private const val HUNDRED = 100
    private val ONE_HUNDRED = BigDecimal(HUNDRED)

    /** The template at [path], with the association's crest in its header. */
    fun loadTemplate(path: String): String =
        ClassPathResource(path).inputStream.use { it.readBytes().decodeToString() }.replace("{{logo_src}}", crest)

    /** The crest as a `data:` URI, so the renderer never does a file or network lookup. */
    private val crest: String by lazy {
        try {
            val bytes = ClassPathResource(CREST_PATH).inputStream.use { it.readBytes() }
            "data:image/png;base64,${Base64.getEncoder().encodeToString(bytes)}"
        } catch (@Suppress("TooGenericExceptionCaught") e: Exception) {
            log.warn("Crest logo not found at {}: {}", CREST_PATH, e.message)
            ""
        }
    }

    fun renderPdf(html: String): ByteArray {
        val renderer = ITextRenderer()
        renderer.setDocumentFromString(html)
        renderer.layout()
        return ByteArrayOutputStream().use { out ->
            renderer.createPDF(out)
            out.toByteArray()
        }
    }

    /** Minimal XML/HTML escaping for values interpolated into the XHTML template. */
    fun esc(value: String): String = value
        .replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
        .replace("\"", "&quot;")

    /** Fills in who issues a receipt or payment note and who pays it. */
    fun String.withParties(association: AssociationProperties, payer: Parent): String = this
        .replace("{{assoc_address}}", esc(association.address))
        .replace("{{assoc_nif}}", esc(association.nif))
        .replace("{{assoc_email}}", esc(association.email))
        .replace("{{assoc_phone}}", esc(association.phone))
        .replace("{{assoc_website}}", esc(association.website))
        .replace("{{payer_name}}", esc(payer.name))
        .replace("{{payer_nif}}", esc(payer.nif ?: "—"))

    fun money(value: BigDecimal): String = value.setScale(2, RoundingMode.HALF_UP).toPlainString()

    /** [money] with the Portuguese decimal comma. */
    fun moneyPt(value: BigDecimal): String = money(value).replace('.', ',')

    fun sumAmount(items: List<InvoiceLineItem>, selector: (InvoiceLineItem) -> BigDecimal): BigDecimal =
        items.fold(BigDecimal.ZERO) { acc, item -> acc.add(selector(item)) }

    fun lineVat(item: InvoiceLineItem): BigDecimal {
        val base = item.amount.subtract(item.discount)
        return base.multiply(item.vatRate).divide(ONE_HUNDRED, 2, RoundingMode.HALF_UP)
    }

    /**
     * The `<tr>` rows of the Código / Descrição / Qtd / Preço / IVA / Desc table, with amounts
     * written by [format]. A discount is shown as a negative amount when [discountAsNegative].
     */
    fun lineItemRows(
        lineItems: List<InvoiceLineItem>,
        format: (BigDecimal) -> String = ::money,
        discountAsNegative: Boolean = false,
    ): String =
        lineItems.joinToString("") { item ->
            "<tr>" +
                "<td>${esc(item.type.receiptCode)}</td>" +
                "<td>${esc(item.description)}</td>" +
                "<td class=\"num\">1</td>" +
                "<td class=\"num\">${format(item.amount)} &#8364;</td>" +
                "<td class=\"num\">${item.vatRate.stripTrailingZeros().toPlainString()}%</td>" +
                "<td class=\"num\">${discount(item.discount, format, discountAsNegative)} &#8364;</td>" +
                "</tr>"
        }

    /** A discount as written on a bill: negative ("-1,25") when [asNegative] and there is one. */
    fun discount(value: BigDecimal, format: (BigDecimal) -> String, asNegative: Boolean): String =
        if (asNegative && value.signum() > 0) "-${format(value)}" else format(value)
}
