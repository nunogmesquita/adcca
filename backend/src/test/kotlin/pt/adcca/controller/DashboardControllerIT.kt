package pt.adcca.controller

import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.get
import pt.adcca.IntegrationTestBase

class DashboardControllerIT : IntegrationTestBase() {

    @Autowired
    private lateinit var mockMvc: MockMvc

    @Test
    fun `Should return financial dashboard`() {
        mockMvc.get("/api/v1/admin/dashboard/financial")
            .andExpect {
                status { isOk() }
                jsonPath("$.revenueThisMonth") { exists() }
                jsonPath("$.outstandingDebt") { exists() }
                jsonPath("$.paymentRate") { exists() }
                jsonPath("$.revenuePerMonth") { isArray() }
                jsonPath("$.revenuePerSport") { isArray() }
                jsonPath("$.topDebtors") { isArray() }
            }
    }

    @Test
    fun `Should return financial dashboard with period filter`() {
        mockMvc.get("/api/v1/admin/dashboard/financial") {
            param("period", "THIS_MONTH")
        }.andExpect {
            status { isOk() }
            jsonPath("$.unifiedMetrics") { exists() }
        }
    }

    @Test
    fun `Should return financial dashboard with date range`() {
        mockMvc.get("/api/v1/admin/dashboard/financial") {
            param("from", "2025-01-01")
            param("to", "2025-12-31")
        }.andExpect {
            status { isOk() }
            jsonPath("$.unifiedMetrics") { exists() }
        }
    }

    @Test
    fun `Should return financial export`() {
        mockMvc.get("/api/v1/admin/dashboard/financial/export")
            .andExpect {
                status { isOk() }
                jsonPath("$") { isArray() }
            }
    }

    @Test
    fun `Should return financial export with filters`() {
        mockMvc.get("/api/v1/admin/dashboard/financial/export") {
            param("period", "THIS_MONTH")
            param("type", "REVENUE")
        }.andExpect {
            status { isOk() }
            jsonPath("$") { isArray() }
        }
    }
}
