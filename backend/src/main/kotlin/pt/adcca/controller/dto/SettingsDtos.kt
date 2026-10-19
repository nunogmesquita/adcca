package pt.adcca.controller.dto

import jakarta.validation.constraints.Max
import jakarta.validation.constraints.Min
import jakarta.validation.constraints.NotNull
import jakarta.validation.constraints.Size
import java.math.BigDecimal

private const val MAX_DISCOUNT = 100L
private const val MAX_PAYMENT_DAY = 28L
private const val MAX_PAYMENT_DAYS = 90L
private const val MAX_MONTH = 12L
private const val MAX_DAY = 31L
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
    val paymentDueDays: Int,
    val paymentGraceDays: Int,
    val paymentReminderIntervalDays: Int,
    val birthdayEmailEnabled: Boolean,
    val schedulesInfoItems: List<String>,
    val seasonEndMonth: Int,
    val seasonEndDay: Int,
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
    @field:Min(0)
    @field:Max(MAX_PAYMENT_DAYS)
    var paymentDueDays: Int,

    @field:NotNull
    @field:Min(0)
    @field:Max(MAX_PAYMENT_DAYS)
    var paymentGraceDays: Int,

    @field:NotNull
    @field:Min(1)
    @field:Max(MAX_PAYMENT_DAYS)
    var paymentReminderIntervalDays: Int,

    @field:NotNull
    var birthdayEmailEnabled: Boolean,

    @field:NotNull
    @field:Size(max = MAX_SCHEDULES_INFO_ITEMS)
    var schedulesInfoItems: List<String>,

    // Optional so a client that does not know these fields can still save the payment and discount
    // settings above: null keeps the stored value.
    @field:Min(1)
    @field:Max(MAX_MONTH)
    var seasonEndMonth: Int? = null,

    @field:Min(1)
    @field:Max(MAX_DAY)
    var seasonEndDay: Int? = null,
)
