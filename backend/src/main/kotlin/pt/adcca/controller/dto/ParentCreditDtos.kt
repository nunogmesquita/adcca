package pt.adcca.controller.dto

import jakarta.validation.constraints.DecimalMin
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.NotNull
import jakarta.validation.constraints.Size
import java.math.BigDecimal
import pt.adcca.error.Messages

data class AddParentCreditRequest(
    @field:NotNull(message = Messages.PARENT_CREDIT_VALUE_REQUIRED)
    @field:DecimalMin(value = "0.01", message = Messages.VALUE_POSITIVE)
    val amount: BigDecimal,

    @field:NotBlank(message = Messages.REASON_REQUIRED)
    @field:Size(max = 500)
    val reason: String,
)

data class ParentCreditResponse(
    val id: String,
    val parentId: String,
    val amount: BigDecimal,
    val remaining: BigDecimal,
    val reason: String,
    val appliedInvoiceId: String?,
    val createdAt: String?,
)

data class ParentBalanceResponse(
    val parentId: String,
    val availableBalance: BigDecimal,
    val credits: List<ParentCreditResponse>,
)
