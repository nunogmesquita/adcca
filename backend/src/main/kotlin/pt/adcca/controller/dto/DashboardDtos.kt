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
