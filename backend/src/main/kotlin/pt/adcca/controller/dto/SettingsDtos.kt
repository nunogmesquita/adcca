package pt.adcca.controller.dto

import jakarta.validation.constraints.Email
import jakarta.validation.constraints.Max
import jakarta.validation.constraints.Min
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.NotNull
import java.math.BigDecimal

private const val MAX_DISCOUNT = 100L
private const val MAX_PAYMENT_DAY = 28L

data class SettingsResponse(
    val siblingDiscount: BigDecimal,
    val multiActivityDiscount: BigDecimal,
    val coachChildDiscount: BigDecimal,
    val siblingMultiActivityCumulative: Boolean,
    val siblingCoachChildCumulative: Boolean,
    val multiActivityCoachChildCumulative: Boolean,
    val paymentDayOfMonth: Int,
)

data class UpdateSettingsRequest(
    @field:NotNull
    @field:Min(0)
    @field:Max(MAX_DISCOUNT)
    val siblingDiscount: BigDecimal,

    @field:NotNull
    @field:Min(0)
    @field:Max(MAX_DISCOUNT)
    val multiActivityDiscount: BigDecimal,

    @field:NotNull
    @field:Min(0)
    @field:Max(MAX_DISCOUNT)
    val coachChildDiscount: BigDecimal,

    @field:NotNull
    val siblingMultiActivityCumulative: Boolean,

    @field:NotNull
    val siblingCoachChildCumulative: Boolean,

    @field:NotNull
    val multiActivityCoachChildCumulative: Boolean,

    @field:NotNull
    @field:Min(1)
    @field:Max(MAX_PAYMENT_DAY)
    val paymentDayOfMonth: Int,
)

data class InviteAdminRequest(
    @field:NotBlank
    @field:Email
    val email: String,
)
