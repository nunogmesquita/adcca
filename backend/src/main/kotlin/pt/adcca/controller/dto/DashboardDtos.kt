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
    /** The public Loja: orders by payment date, less refunds. */
    val totalShopRevenue: BigDecimal,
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

// --- Rich Financial Report (Task 8) ---

/**
 * Full data set for the rich financial report (PDF / Print). Aggregates the figures already shown
 * piecemeal on the dashboard into a single period-scoped payload: a human-readable period heading,
 * summary totals, revenue/cost category breakdowns, a period-aware sport breakdown, the current
 * top-debtors snapshot, and the itemized rows that back the CSV export.
 */
data class FinancialReportData(
    val periodLabel: String,
    val fromDate: String,
    val toDate: String,
    val generatedAt: String,
    val totalInvoiceRevenue: BigDecimal,
    /** The public Loja: orders by payment date, less refunds. */
    val totalShopRevenue: BigDecimal,
    val totalCustomRevenue: BigDecimal,
    val totalCustomCosts: BigDecimal,
    val netProfitLoss: BigDecimal,
    val revenueByCategory: List<CategoryBreakdownResponse>,
    val costByCategory: List<CategoryBreakdownResponse>,
    val revenueBySport: List<SportRevenueResponse>,
    val topDebtors: List<DebtorResponse>,
    val rows: List<FinancialExportRow>,
)
