package pt.adcca.controller.dto

import com.fasterxml.jackson.annotation.JsonProperty
import jakarta.validation.constraints.DecimalMin
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.NotNull
import pt.adcca.error.Messages
import pt.adcca.model.FinancialEntry
import java.math.BigDecimal
import java.time.LocalDate

/**
 * Whether a coach payment is the assumed monthly fee (recurring template or a
 * generated child of it) or a one-off extra payment (e.g. extra hours).
 */
enum class CoachPaymentKind { REGULAR, EXTRA }

data class CreateCoachPaymentRequest(
    @field:NotBlank(message = Messages.FINANCIAL_DESCRIPTION_REQUIRED)
    val description: String,

    @field:NotNull(message = Messages.FINANCIAL_AMOUNT_POSITIVE)
    @field:DecimalMin(value = "0.01", message = Messages.FINANCIAL_AMOUNT_POSITIVE)
    val amount: BigDecimal,

    @field:NotNull(message = Messages.FINANCIAL_DATE_REQUIRED)
    val date: LocalDate,

    val isRecurring: Boolean = false,

    val recurrenceEnd: LocalDate? = null,
)

data class UpdateCoachPaymentRequest(
    @field:NotBlank(message = Messages.FINANCIAL_DESCRIPTION_REQUIRED)
    val description: String,

    @field:NotNull(message = Messages.FINANCIAL_AMOUNT_POSITIVE)
    @field:DecimalMin(value = "0.01", message = Messages.FINANCIAL_AMOUNT_POSITIVE)
    val amount: BigDecimal,

    @field:NotNull(message = Messages.FINANCIAL_DATE_REQUIRED)
    val date: LocalDate,

    val recurrenceEnd: LocalDate? = null,
)

data class CoachPaymentResponse(
    val id: String,
    val coachId: String?,
    val description: String,
    val amount: BigDecimal,
    val date: String,
    @get:JsonProperty("isRecurring")
    val isRecurring: Boolean,
    val recurrenceEnd: String?,
    val parentEntryId: String?,
    val kind: CoachPaymentKind,
    val createdAt: String?,
)

fun FinancialEntry.toCoachPaymentResponse(): CoachPaymentResponse {
    val kind = if (isRecurring || parentEntry != null) {
        CoachPaymentKind.REGULAR
    } else {
        CoachPaymentKind.EXTRA
    }
    return CoachPaymentResponse(
        id = id.toString(),
        coachId = coach?.id?.toString(),
        description = description,
        amount = amount,
        date = date.toString(),
        isRecurring = isRecurring,
        recurrenceEnd = recurrenceEnd?.toString(),
        parentEntryId = parentEntry?.id?.toString(),
        kind = kind,
        createdAt = createdAt?.toString(),
    )
}
