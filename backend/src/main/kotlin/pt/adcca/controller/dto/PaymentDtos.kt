package pt.adcca.controller.dto

import java.math.BigDecimal

data class AthletePaymentOverviewResponse(
    val athleteId: String,
    val athleteName: String,
    val enrollments: List<EnrollmentPaymentResponse>,
    val athleteFeeOverride: FeeOverrideInfo? = null,
    val totalMonthlyFee: BigDecimal,
)

data class FeeOverrideInfo(
    val amount: BigDecimal,
    val note: String?,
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
    val isOverridden: Boolean = false,
    val overrideNote: String? = null,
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

// --- Fee Override Request DTOs ---

data class SetFeeOverrideRequest(
    val amount: BigDecimal,
    val note: String? = null,
)
