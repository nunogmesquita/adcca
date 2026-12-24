package pt.adcca.controller.dto

import jakarta.validation.constraints.Max
import jakarta.validation.constraints.Min
import jakarta.validation.constraints.NotNull
import jakarta.validation.constraints.Size
import java.math.BigDecimal

private const val MAX_DISCOUNT = 100L
private const val MAX_PAYMENT_DAY = 28L
private const val MAX_PAYMENT_DAYS = 90L
const val MAX_SCHEDULES_INFO_ITEMS = 20
const val MAX_SCHEDULES_INFO_ITEM_LENGTH = 300

data class SettingsResponse(
    val siblingDiscount: BigDecimal,
    val multiActivityDiscount: BigDecimal,
    val coachChildDiscount: BigDecimal,
    val siblingMultiActivityCumulative: Boolean,
    val siblingCoachChildCumulative: Boolean,
    val multiActivityCoachChildCumulative: Boolean,
    val educatorChildDiscount: BigDecimal,
    val siblingEducatorChildCumulative: Boolean,
    val multiActivityEducatorChildCumulative: Boolean,
    val coachChildEducatorChildCumulative: Boolean,
    val paymentDayOfMonth: Int,
    val paymentDueDays: Int,
    val paymentGraceDays: Int,
    val paymentReminderIntervalDays: Int,
    val invoicesOnPaymentPage: Boolean,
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

    // The educator-child fields are optional so a page opened before they existed saves without
    // touching them.
    @field:Min(0)
    @field:Max(MAX_DISCOUNT)
    var educatorChildDiscount: BigDecimal? = null,

    var siblingEducatorChildCumulative: Boolean? = null,

    var multiActivityEducatorChildCumulative: Boolean? = null,

    var coachChildEducatorChildCumulative: Boolean? = null,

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

    /** Optional, as the educator-child fields are. */
    var invoicesOnPaymentPage: Boolean? = null,

    @field:NotNull
    var birthdayEmailEnabled: Boolean,

    @field:NotNull
    @field:Size(max = MAX_SCHEDULES_INFO_ITEMS)
    var schedulesInfoItems: List<String>,
)
