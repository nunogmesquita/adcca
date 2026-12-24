package pt.adcca.controller.dto

import java.math.BigDecimal
import pt.adcca.model.IfthenpayTransaction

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
    val dueDate: String?,
    val paymentNoteNumber: String?,
    val sentAt: String?,
    val paidAt: String?,
    val createdAt: String?,
    /** How many invoice files (the certified fatura, say) are attached. */
    val attachmentCount: Int = 0,
    /** The Férias edition a Férias invoice is for; null for any other invoice. */
    val feriasEdition: String? = null,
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
    val dueDate: String?,
    val paymentNoteNumber: String?,
    val sentAt: String?,
    val paidAt: String?,
    val createdAt: String?,
    val attachmentCount: Int = 0,
    val lineItems: List<InvoiceLineItemResponse>,
    val payments: List<PaymentInstrumentResponse>,
    /** Opens our payment page; only while the invoice can be paid. */
    val paymentToken: String?,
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

/** One Multibanco reference or MB WAY link issued for an invoice. */
data class PaymentInstrumentResponse(
    val orderId: String,
    val method: String,
    val status: String,
    val amount: BigDecimal,
    val entity: String?,
    val reference: String?,
    val payLinkUrl: String?,
    val expiresAt: String?,
    val paidAt: String?,
)

fun IfthenpayTransaction.toResponse() = PaymentInstrumentResponse(
    orderId = orderId,
    method = method.name,
    status = status.name,
    amount = amount,
    entity = entity,
    reference = reference,
    payLinkUrl = payLinkUrl,
    expiresAt = expiresAt?.toString(),
    paidAt = paidAt?.toString(),
)

/** Result of a manual invoice pass: [ran] is false before the month's payment day. */
data class BatchRunResponse(val ran: Boolean, val generated: Int, val errors: Int)
