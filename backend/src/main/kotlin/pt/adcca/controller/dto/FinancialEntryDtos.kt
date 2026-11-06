package pt.adcca.controller.dto

import com.fasterxml.jackson.annotation.JsonProperty
import jakarta.validation.constraints.DecimalMin
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.NotNull
import java.math.BigDecimal
import java.time.LocalDate
import pt.adcca.error.Messages
import pt.adcca.model.FinancialEntry

data class CreateFinancialEntryRequest(
    @field:NotNull(message = Messages.FINANCIAL_CATEGORY_ID_REQUIRED)
    val categoryId: String,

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

data class UpdateFinancialEntryRequest(
    val categoryId: String? = null,

    @field:NotBlank(message = Messages.FINANCIAL_DESCRIPTION_REQUIRED)
    val description: String,

    @field:NotNull(message = Messages.FINANCIAL_AMOUNT_POSITIVE)
    @field:DecimalMin(value = "0.01", message = Messages.FINANCIAL_AMOUNT_POSITIVE)
    val amount: BigDecimal,

    @field:NotNull(message = Messages.FINANCIAL_DATE_REQUIRED)
    val date: LocalDate,

    val recurrenceEnd: LocalDate? = null,
)

data class FinancialEntryResponse(
    val id: String,
    val categoryId: String,
    val categoryName: String,
    val categoryType: String,
    val description: String,
    val amount: BigDecimal,
    val date: String,
    @get:JsonProperty("isRecurring")
    val isRecurring: Boolean,
    val recurrenceEnd: String?,
    val parentEntryId: String?,
    val coachId: String?,
    val createdAt: String?,
    /** How many invoice files are attached. */
    val attachmentCount: Int = 0,
)

fun FinancialEntry.toResponse(attachmentCount: Int = 0) = FinancialEntryResponse(
    id = id.toString(),
    categoryId = category.id.toString(),
    categoryName = category.name,
    categoryType = category.type.name,
    description = description,
    amount = amount,
    date = date.toString(),
    isRecurring = isRecurring,
    recurrenceEnd = recurrenceEnd?.toString(),
    parentEntryId = parentEntry?.id?.toString(),
    coachId = coach?.id?.toString(),
    createdAt = createdAt?.toString(),
    attachmentCount = attachmentCount,
)
