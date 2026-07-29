package pt.adcca.controller.dto

import jakarta.validation.constraints.DecimalMin
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.NotNull
import jakarta.validation.constraints.Size
import java.math.BigDecimal

data class AddParentCreditRequest(
    @field:NotNull(message = "Valor é obrigatório")
    @field:DecimalMin(value = "0.01", message = "Valor deve ser positivo")
    val amount: BigDecimal,

    @field:NotBlank(message = "Motivo é obrigatório")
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
