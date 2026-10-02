package pt.adcca.controller

import java.time.LocalDate
import org.springframework.http.ContentDisposition
import org.springframework.http.HttpHeaders
import org.springframework.http.MediaType
import org.springframework.http.ResponseEntity
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.FinancialDashboardResponse
import pt.adcca.controller.dto.FinancialExportRow
import pt.adcca.model.enums.FinancialCategoryType
import pt.adcca.model.enums.FinancialPeriod
import pt.adcca.service.FinancialDashboardService
import pt.adcca.service.FinancialReportPdfService
import pt.adcca.service.FinancialReportService

@RestController
@RequestMapping("/api/v1/admin/dashboard")
@PreAuthorize("hasRole('ADMIN')")
class DashboardController(
    private val financialDashboardService: FinancialDashboardService,
    private val financialReportService: FinancialReportService,
    private val financialReportPdfService: FinancialReportPdfService,
) {

    @GetMapping("/financial")
    fun getFinancialDashboard(
        @RequestParam(required = false) period: FinancialPeriod?,
        @RequestParam(required = false) from: LocalDate?,
        @RequestParam(required = false) to: LocalDate?,
        @RequestParam(required = false) season: String?,
    ): FinancialDashboardResponse {
        val baseDashboard = financialDashboardService.getDashboard()
        val unifiedMetrics = financialReportService.getUnifiedMetrics(period, from, to, season)
        return baseDashboard.copy(unifiedMetrics = unifiedMetrics)
    }

    @GetMapping("/financial/export")
    fun getFinancialExport(
        @RequestParam(required = false) period: FinancialPeriod?,
        @RequestParam(required = false) from: LocalDate?,
        @RequestParam(required = false) to: LocalDate?,
        @RequestParam(required = false) type: FinancialCategoryType?,
        @RequestParam(required = false) season: String?,
    ): List<FinancialExportRow> {
        return financialReportService.getExportData(period, from, to, type, season)
    }

    @GetMapping("/financial/report.pdf", produces = [MediaType.APPLICATION_PDF_VALUE])
    fun getFinancialReportPdf(
        @RequestParam(required = false) period: FinancialPeriod?,
        @RequestParam(required = false) from: LocalDate?,
        @RequestParam(required = false) to: LocalDate?,
        @RequestParam(required = false) season: String?,
    ): ResponseEntity<ByteArray> {
        val data = financialReportService.getReportData(period, from, to, season)
        val pdf = financialReportPdfService.generate(data)
        val headers = HttpHeaders().apply {
            contentType = MediaType.APPLICATION_PDF
            contentDisposition = ContentDisposition.inline().filename("relatorio-financeiro.pdf").build()
        }
        return ResponseEntity.ok().headers(headers).body(pdf)
    }
}
