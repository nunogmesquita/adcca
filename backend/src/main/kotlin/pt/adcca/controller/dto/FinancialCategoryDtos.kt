package pt.adcca.controller.dto

import com.fasterxml.jackson.annotation.JsonProperty
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.NotNull
import pt.adcca.error.Messages
import pt.adcca.model.FinancialCategory
import pt.adcca.model.enums.FinancialCategoryType

data class CreateFinancialCategoryRequest(
    @field:NotBlank(message = Messages.FINANCIAL_DESCRIPTION_REQUIRED)
    val name: String,

    @field:NotNull(message = Messages.FINANCIAL_TYPE_REQUIRED)
    val type: FinancialCategoryType,
)

data class UpdateFinancialCategoryRequest(
    @field:NotBlank(message = Messages.FINANCIAL_DESCRIPTION_REQUIRED)
    val name: String,

    @field:NotNull(message = Messages.FINANCIAL_TYPE_REQUIRED)
    val type: FinancialCategoryType,
)

data class FinancialCategoryResponse(
    val id: String,
    val name: String,
    val type: String,
    val systemKey: String?,
    @get:JsonProperty("allowsManualEntries")
    val allowsManualEntries: Boolean,
    val createdAt: String?,
)

fun FinancialCategory.toResponse() = FinancialCategoryResponse(
    id = id.toString(),
    name = name,
    type = type.name,
    systemKey = systemKey?.name,
    allowsManualEntries = allowsManualEntries,
    createdAt = createdAt?.toString(),
)
