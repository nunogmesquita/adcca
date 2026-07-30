package pt.adcca.controller

import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.FinancialDashboardResponse
import pt.adcca.service.FinancialDashboardService

@RestController
@RequestMapping("/api/v1/admin/dashboard")
class DashboardController(
    private val financialDashboardService: FinancialDashboardService,
) {

    @GetMapping("/financial")
    fun getFinancialDashboard(): FinancialDashboardResponse {
        return financialDashboardService.getDashboard()
    }
}
