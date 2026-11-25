package pt.adcca.controller.dto

import jakarta.validation.constraints.DecimalMin
import jakarta.validation.constraints.Max
import jakarta.validation.constraints.Min
import jakarta.validation.constraints.Size
import java.math.BigDecimal
import pt.adcca.error.Messages

private const val MIN_JOIN_MONTH_PERCENTAGE = 0L
private const val MAX_JOIN_MONTH_PERCENTAGE = 100L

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
    val level: String,
    val activityId: String,
    val feeBreakdown: FeeBreakdownResponse,
)

data class FeeBreakdownResponse(
    val basePrice: BigDecimal,
    val discounts: List<DiscountLineResponse>,
    val totalMonthlyFee: BigDecimal,
    val isOverridden: Boolean = false,
    val overrideNote: String? = null,
    /** The fee before discounts, prorated like [totalMonthlyFee]; null when it equals it. */
    val billedBase: BigDecimal? = null,
)

data class DiscountLineResponse(
    val label: String,
    val percentage: BigDecimal,
    val amount: BigDecimal,
)

// --- Fee Override Request DTOs ---

data class SetFeeOverrideRequest(
    @field:DecimalMin(value = "0", message = Messages.VALUE_NOT_NEGATIVE)
    val amount: BigDecimal,
    @field:Size(max = 500)
    val note: String? = null,
)

data class SetJoinMonthPercentageRequest(
    @field:Min(MIN_JOIN_MONTH_PERCENTAGE)
    @field:Max(MAX_JOIN_MONTH_PERCENTAGE)
    val percentage: Int,
)
