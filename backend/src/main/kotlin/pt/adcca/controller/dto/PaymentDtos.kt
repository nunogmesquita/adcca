package pt.adcca.controller.dto

import java.math.BigDecimal

data class AthletePaymentOverviewResponse(
    val athleteId: String,
    val athleteName: String,
    val enrollments: List<EnrollmentPaymentResponse>,
)

data class EnrollmentPaymentResponse(
    val enrollmentId: String,
    val sport: String,
    val levelGroup: String,
    val activityId: String?,
    val feeBreakdown: FeeBreakdownResponse,
    val payments: List<MonthlyPaymentResponse>,
)

data class FeeBreakdownResponse(
    val basePrice: BigDecimal,
    val discounts: List<DiscountLineResponse>,
    val totalMonthlyFee: BigDecimal,
)

data class DiscountLineResponse(
    val label: String,
    val percentage: BigDecimal,
    val amount: BigDecimal,
)

data class MonthlyPaymentResponse(
    val paymentId: String?,
    val referenceMonth: String,
    val amount: BigDecimal,
    val status: String,
    val paidAt: String?,
)
