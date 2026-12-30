package pt.adcca.service

import org.springframework.stereotype.Service
import pt.adcca.controller.dto.CategoryBreakdownResponse
import pt.adcca.controller.dto.DebtorResponse
import pt.adcca.controller.dto.FinancialExportRow
import pt.adcca.controller.dto.FinancialReportData
import pt.adcca.controller.dto.SportRevenueResponse
import pt.adcca.service.PdfTemplateSupport.esc
import pt.adcca.service.PdfTemplateSupport.money

/** Renders a [FinancialReportData] aggregate into a PDF, the way every document is ([PdfTemplateSupport]). */
@Service
class FinancialReportPdfService {

    private val template: String by lazy { PdfTemplateSupport.loadTemplate(TEMPLATE_PATH) }

    /** Renders [data] into PDF bytes. */
    fun generate(data: FinancialReportData): ByteArray = PdfTemplateSupport.renderPdf(fillTemplate(data))

    private fun fillTemplate(data: FinancialReportData): String =
        template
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

    private companion object {
        const val TEMPLATE_PATH = "receipt/report-template.html"
        const val MOVEMENT_COLS = 6
    }
}
