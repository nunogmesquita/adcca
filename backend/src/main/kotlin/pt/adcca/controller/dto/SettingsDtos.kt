package pt.adcca.controller.dto

import jakarta.validation.constraints.Email
import jakarta.validation.constraints.Max
import jakarta.validation.constraints.Min
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.NotNull
import jakarta.validation.constraints.Size
import java.math.BigDecimal

private const val MAX_DISCOUNT = 100L
private const val MAX_PAYMENT_DAY = 28L
const val MAX_SCHEDULES_INFO_ITEMS = 20
const val MAX_SCHEDULES_INFO_ITEM_LENGTH = 300

data class SettingsResponse(
    val siblingDiscount: BigDecimal,
    val multiActivityDiscount: BigDecimal,
    val coachChildDiscount: BigDecimal,
    val siblingMultiActivityCumulative: Boolean,
    val siblingCoachChildCumulative: Boolean,
    val multiActivityCoachChildCumulative: Boolean,
    val paymentDayOfMonth: Int,
    val paymentReminderDayOfMonth: Int,
    val birthdayEmailEnabled: Boolean,
    val schedulesInfoItems: List<String>,
)

data class UpdateSettingsRequest(
    @field:NotNull
    @field:Min(0)
    @field:Max(MAX_DISCOUNT)
    var siblingDiscount: BigDecimal,

    @field:NotNull
    @field:Min(0)
    @field:Max(MAX_DISCOUNT)
    var multiActivityDiscount: BigDecimal,

    @field:NotNull
    @field:Min(0)
    @field:Max(MAX_DISCOUNT)
    var coachChildDiscount: BigDecimal,

    @field:NotNull
    var siblingMultiActivityCumulative: Boolean,

    @field:NotNull
    var siblingCoachChildCumulative: Boolean,

    @field:NotNull
    var multiActivityCoachChildCumulative: Boolean,

    @field:NotNull
    @field:Min(1)
    @field:Max(MAX_PAYMENT_DAY)
    var paymentDayOfMonth: Int,

    @field:NotNull
    @field:Min(1)
    @field:Max(MAX_PAYMENT_DAY)
    var paymentReminderDayOfMonth: Int,

    @field:NotNull
    var birthdayEmailEnabled: Boolean,

    @field:NotNull
    @field:Size(max = MAX_SCHEDULES_INFO_ITEMS)
    var schedulesInfoItems: List<String>,
)

data class InviteAdminRequest(
    @field:NotBlank
    @field:Email
    val email: String,
)
