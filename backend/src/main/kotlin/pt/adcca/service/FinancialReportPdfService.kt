package pt.adcca.service

import java.io.ByteArrayOutputStream
import java.math.BigDecimal
import java.math.RoundingMode
import java.util.Base64
import org.slf4j.LoggerFactory
import org.springframework.core.io.ClassPathResource
import org.springframework.stereotype.Service
import org.xhtmlrenderer.pdf.ITextRenderer
import pt.adcca.controller.dto.CategoryBreakdownResponse
import pt.adcca.controller.dto.DebtorResponse
import pt.adcca.controller.dto.FinancialExportRow
import pt.adcca.controller.dto.FinancialReportData
import pt.adcca.controller.dto.SportRevenueResponse

/**
 * Renders a [FinancialReportData] aggregate into a PDF via Flying Saucer, reusing the same
 * iText/OpenPDF rendering pipeline as [ReceiptPdfService]: a classpath XHTML template with
 * `{{placeholders}}`, the ADCCA crest embedded as a base64 data URI, and strict XHTML so the
 * renderer never does a network/relative lookup.
 */
@Service
class FinancialReportPdfService {

    private val log = LoggerFactory.getLogger(FinancialReportPdfService::class.java)

    private val template: String by lazy {
        ClassPathResource(TEMPLATE_PATH).inputStream.use { it.readBytes().decodeToString() }
    }

    private val logoDataUri: String by lazy { buildLogoDataUri() }

    /** Renders [data] into PDF bytes. */
    fun generate(data: FinancialReportData): ByteArray {
        val html = fillTemplate(data)
        val renderer = ITextRenderer()
        renderer.setDocumentFromString(html)
        renderer.layout()
        return ByteArrayOutputStream().use { out ->
            renderer.createPDF(out)
            out.toByteArray()
        }
    }

    private fun fillTemplate(data: FinancialReportData): String =
        template
            .replace("{{logo_src}}", logoDataUri)
            .replace("{{period_label}}", esc(data.periodLabel))
            .replace("{{from_date}}", esc(data.fromDate))
            .replace("{{to_date}}", esc(data.toDate))
            .replace("{{generated_at}}", esc(data.generatedAt))
            .replace("{{total_invoice_revenue}}", money(data.totalInvoiceRevenue))
            .replace("{{total_shop_revenue}}", money(data.totalShopRevenue))
            .replace("{{total_custom_revenue}}", money(data.totalCustomRevenue))
            .replace("{{total_custom_costs}}", money(data.totalCustomCosts))
            .replace("{{net_profit_loss}}", money(data.netProfitLoss))
            .replace("{{revenue_category_rows}}", categoryRows(data.revenueByCategory))
            .replace("{{cost_category_rows}}", categoryRows(data.costByCategory))
            .replace("{{sport_rows}}", sportRows(data.revenueBySport))
            .replace("{{debtor_rows}}", debtorRows(data.topDebtors))
            .replace("{{movement_rows}}", movementRows(data.rows))

    private fun categoryRows(items: List<CategoryBreakdownResponse>): String =
        if (items.isEmpty()) {
            emptyRow(2)
        } else {
            items.joinToString("") { item ->
                "<tr><td>${esc(item.category)}</td><td class=\"num\">${money(item.amount)} &#8364;</td></tr>"
            }
        }

    private fun sportRows(items: List<SportRevenueResponse>): String =
        if (items.isEmpty()) {
            emptyRow(2)
        } else {
            items.joinToString("") { item ->
                "<tr><td>${esc(item.sport)}</td><td class=\"num\">${money(item.revenue)} &#8364;</td></tr>"
            }
        }

    private fun debtorRows(items: List<DebtorResponse>): String =
        if (items.isEmpty()) {
            emptyRow(2)
        } else {
            items.joinToString("") { item ->
                "<tr><td>${esc(item.parentName)}</td>" +
                    "<td class=\"num\">${money(item.amountOwed)} &#8364;</td></tr>"
            }
        }

    private fun movementRows(items: List<FinancialExportRow>): String =
        if (items.isEmpty()) {
            emptyRow(MOVEMENT_COLS)
        } else {
            items.joinToString("") { row ->
                "<tr>" +
                    "<td>${esc(row.date)}</td>" +
                    "<td>${esc(row.source)}</td>" +
                    "<td>${esc(row.category)}</td>" +
                    "<td>${esc(row.description)}</td>" +
                    "<td>${esc(typeLabel(row.type))}</td>" +
                    "<td class=\"num\">${money(row.amount)} &#8364;</td>" +
                    "</tr>"
            }
        }

    private fun typeLabel(type: String): String = if (type == "REVENUE") "Receita" else "Custo"

    private fun emptyRow(span: Int): String =
        "<tr><td class=\"muted\" colspan=\"$span\">Sem dados</td></tr>"

    private fun money(value: BigDecimal): String = value.setScale(2, RoundingMode.HALF_UP).toPlainString()

    private fun buildLogoDataUri(): String =
        try {
            val bytes = ClassPathResource(LOGO_PATH).inputStream.use { it.readBytes() }
            "data:image/png;base64,${Base64.getEncoder().encodeToString(bytes)}"
        } catch (@Suppress("TooGenericExceptionCaught") e: Exception) {
            log.warn("Report crest logo not found at {}: {}", LOGO_PATH, e.message)
            ""
        }

    /** Minimal XML/HTML escaping for values interpolated into the XHTML template. */
    private fun esc(value: String): String = value
        .replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
        .replace("\"", "&quot;")

    companion object {
        private const val TEMPLATE_PATH = "receipt/report-template.html"
        private const val LOGO_PATH = "receipt/logo-adcca.png"
        private const val MOVEMENT_COLS = 6
    }
}
