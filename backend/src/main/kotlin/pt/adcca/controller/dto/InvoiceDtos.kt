package pt.adcca.controller.dto

import java.math.BigDecimal

data class InvoiceResponse(
    val id: String,
    val parentId: String,
    val parentName: String,
    val parentEmail: String,
    val referenceMonth: String,
    val grossAmount: BigDecimal,
    val creditApplied: BigDecimal,
    val netAmount: BigDecimal,
    val status: String,
    val payLinkUrl: String?,
    val sentAt: String?,
    val paidAt: String?,
    val createdAt: String?,
)

data class InvoiceDetailResponse(
    val id: String,
    val parentId: String,
    val parentName: String,
    val parentEmail: String,
    val referenceMonth: String,
    val grossAmount: BigDecimal,
    val creditApplied: BigDecimal,
    val netAmount: BigDecimal,
    val status: String,
    val payLinkUrl: String?,
    val sentAt: String?,
    val paidAt: String?,
    val createdAt: String?,
    val lineItems: List<InvoiceLineItemResponse>,
)

data class InvoiceLineItemResponse(
    val id: String?,
    val description: String,
    val amount: BigDecimal,
    val type: String,
)

data class GenerateInvoiceRequest(
    val parentId: String,
    val referenceMonth: String,
)
