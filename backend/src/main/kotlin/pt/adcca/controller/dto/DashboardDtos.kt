package pt.adcca.controller.dto

import java.math.BigDecimal

data class FinancialDashboardResponse(
    val revenueThisMonth: BigDecimal,
    val outstandingDebt: BigDecimal,
    val paymentRate: PaymentRateResponse,
    val suspendedAthleteCount: Long,
    val creditBalanceOutstanding: BigDecimal,
    val revenuePerMonth: List<MonthlyRevenueResponse>,
    val revenuePerSport: List<SportRevenueResponse>,
    val topDebtors: List<DebtorResponse>,
    // Unified financial metrics (new)
    val unifiedMetrics: UnifiedFinancialMetrics? = null,
)

data class PaymentRateResponse(
    val paid: Int,
    val overdue: Int,
    val pending: Int,
    val total: Int,
)

data class MonthlyRevenueResponse(
    val month: String,
    val revenue: BigDecimal,
)

data class SportRevenueResponse(
    val sport: String,
    val revenue: BigDecimal,
)

data class DebtorResponse(
    val parentId: String,
    val parentName: String,
    val amountOwed: BigDecimal,
)

// --- Unified Financial Metrics ---

data class UnifiedFinancialMetrics(
    val totalInvoiceRevenue: BigDecimal,
    val totalCustomRevenue: BigDecimal,
    val totalCustomCosts: BigDecimal,
    val netProfitLoss: BigDecimal,
    val profitLossPerMonth: List<MonthlyProfitLossResponse>,
    val revenueByCategoryBreakdown: List<CategoryBreakdownResponse>,
    val costByCategoryBreakdown: List<CategoryBreakdownResponse>,
    val yearOverYear: YearOverYearResponse,
)

data class MonthlyProfitLossResponse(
    val month: String,
    val revenue: BigDecimal,
    val costs: BigDecimal,
    val netProfitLoss: BigDecimal,
)

data class CategoryBreakdownResponse(
    val category: String,
    val amount: BigDecimal,
)

data class YearOverYearResponse(
    val currentYear: Int,
    val previousYear: Int,
    val currentYearData: List<YearOverYearMonthResponse>,
    val previousYearData: List<YearOverYearMonthResponse>,
)

data class YearOverYearMonthResponse(
    val month: String,
    val revenue: BigDecimal,
    val costs: BigDecimal,
)
