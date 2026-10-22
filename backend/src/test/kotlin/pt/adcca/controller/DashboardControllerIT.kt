package pt.adcca.controller

import java.math.BigDecimal
import java.time.LocalDate
import org.hamcrest.Matchers.greaterThanOrEqualTo
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.get
import pt.adcca.IntegrationTestBase
import pt.adcca.model.Coach
import pt.adcca.model.FinancialCategory
import pt.adcca.model.FinancialEntry
import pt.adcca.model.enums.FinancialSystemKey
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.FinancialCategoryRepository
import pt.adcca.repository.FinancialEntryRepository

class DashboardControllerIT : IntegrationTestBase() {

    @Autowired
    private lateinit var mockMvc: MockMvc

    @Autowired
    private lateinit var coachRepository: CoachRepository

    @Autowired
    private lateinit var categoryRepository: FinancialCategoryRepository

    @Autowired
    private lateinit var entryRepository: FinancialEntryRepository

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
    fun `Coach payment COST is reflected in dashboard unified metrics`() {
        val coach = coachRepository.save(Coach(name = "Dash Coach ${System.nanoTime()}"))
        val honorarios = categoryRepository.findBySystemKey(FinancialSystemKey.HONORARIOS)!!
        entryRepository.save(
            FinancialEntry(
                category = honorarios,
                description = "Honorários mensais",
                amount = BigDecimal("321.00"),
                date = LocalDate.of(2025, 6, 1),
                coach = coach,
            ),
        )

        mockMvc.get("/api/v1/admin/dashboard/financial") {
            param("period", "CUSTOM")
            param("from", "2025-01-01")
            param("to", "2025-12-31")
        }.andExpect {
            status { isOk() }
            jsonPath("$.unifiedMetrics.totalCustomCosts") { value(greaterThanOrEqualTo(321.0)) }
            jsonPath("$.unifiedMetrics.costByCategoryBreakdown[*].category") {
                value(org.hamcrest.Matchers.hasItem("Honorários"))
            }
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
