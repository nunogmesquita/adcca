package pt.adcca.controller.dto

import com.fasterxml.jackson.annotation.JsonIgnoreProperties
import com.fasterxml.jackson.annotation.JsonProperty
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Pattern
import java.math.BigDecimal
import java.time.Instant
import java.time.LocalDate
import pt.adcca.error.Messages
import pt.adcca.service.PaymentState

enum class PaymentKind { INVOICE, FERIAS, SHOP }

/**
 * What the payment page shows. Whoever has the link can open it, so it names no one: only what is
 * being paid and how much.
 */
data class PaymentPageResponse(
    val kind: PaymentKind,
    /** The invoice's month (yyyy-MM), the Férias edition's name or the Loja order's number. */
    val subject: String,
    val amount: BigDecimal,
    val state: PaymentState,
    val dueDate: LocalDate?,
    val paidAt: Instant?,
    /** What was bought, for a Loja order. */
    val lines: List<PaymentLineResponse>,
    /** False while payments are switched off: the page then says to try later. */
    val available: Boolean,
    /** The server's clock, which the countdown follows: the payer's may be wrong. */
    val now: Instant,
    /** The last MB WAY request, while the payment is open. */
    val mbway: MbwayAttemptResponse?,
    /** The reference that can be paid now, if one was issued. */
    val multibanco: MultibancoResponse?,
)

/** [price] is for one unit. */
data class PaymentLineResponse(val name: String, val size: String?, val quantity: Int, val price: BigDecimal)

enum class MbwayAttemptState { WAITING, REFUSED, EXPIRED, FAILED }

data class MbwayAttemptResponse(
    val state: MbwayAttemptState,
    val expiresAt: Instant,
    /** The last digits of the number that was asked. */
    val phoneEnd: String?,
)

data class MultibancoResponse(
    val entity: String,
    val reference: String,
    val amount: BigDecimal,
    /** The last moment it can be paid. */
    val expiresAt: Instant,
)

data class PayByMbwayRequest(
    @field:NotBlank(message = Messages.SHOP_PHONE_INVALID)
    @field:Pattern(regexp = PT_MOBILE, message = Messages.SHOP_PHONE_INVALID)
    val phone: String,

    /** The amount on the payer's screen; refused when it is no longer right. */
    val amount: BigDecimal,
)

data class PayByMultibancoRequest(val amount: BigDecimal)

/** ifthenpay's signed result of an MB WAY request. */
@JsonIgnoreProperties(ignoreUnknown = true)
data class MbwayResultNotification(
    @JsonProperty("RequestId") val requestId: String,
    @JsonProperty("Status") val status: String,
    @JsonProperty("UpdateAt") val updatedAt: String? = null,
)
