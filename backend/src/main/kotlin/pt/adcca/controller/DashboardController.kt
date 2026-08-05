package pt.adcca.controller

import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.FinancialDashboardResponse
import pt.adcca.model.enums.FinancialPeriod
import pt.adcca.service.FinancialDashboardService
import pt.adcca.service.FinancialReportService
import java.time.LocalDate

@RestController
@RequestMapping("/api/v1/admin/dashboard")
class DashboardController(
    private val financialDashboardService: FinancialDashboardService,
    private val financialReportService: FinancialReportService,
) {

    @GetMapping("/financial")
    fun getFinancialDashboard(
        @RequestParam(required = false) period: FinancialPeriod?,
        @RequestParam(required = false) from: LocalDate?,
        @RequestParam(required = false) to: LocalDate?,
    ): FinancialDashboardResponse {
        val baseDashboard = financialDashboardService.getDashboard()
        val unifiedMetrics = financialReportService.getUnifiedMetrics(period, from, to)
        return baseDashboard.copy(unifiedMetrics = unifiedMetrics)
    }
}
