package pt.adcca.controller.dto

import jakarta.validation.Valid
import jakarta.validation.constraints.NotNull
import java.math.BigDecimal
import java.util.UUID

/**
 * What to do with each invoice that already carries the cancelled enrollment's charges.
 *
 * For non-paid invoices (DRAFT / SENT / OVERDUE):
 *  - KEEP: leave the invoice unchanged (parent still owes it)
 *  - DISABLE: void the enrollment's line items and recompute the invoice totals
 *  - CHANGE_VALUE: set a new amount on the enrollment's line items and recompute
 *
 * For PAID invoices (history is preserved, never mutated):
 *  - KEEP: no change (parent was charged and stays charged)
 *  - CREDIT: issue a parent credit for the reduction (refund-as-credit)
 */
enum class InvoiceAdjustmentAction {
    KEEP,
    DISABLE,
    CHANGE_VALUE,
    CREDIT,
}

data class InvoiceAdjustment(
    @field:NotNull
    val invoiceId: UUID,

    @field:NotNull
    val action: InvoiceAdjustmentAction,

    /** Required for CHANGE_VALUE (non-paid) and CREDIT (paid): the new amount / credit amount. */
    val amount: BigDecimal? = null,
)

/**
 * Admin enrollment-cancellation request. [adjustments] declares, per already-issued invoice, what
 * happens to that invoice. Invoices not listed are left unchanged (KEEP).
 */
data class CancelEnrollmentRequest(
    @field:Valid
    val adjustments: List<InvoiceAdjustment> = emptyList(),
)

data class InvoiceAdjustmentResult(
    val invoiceId: String,
    val action: String,
    val newNetAmount: String?,
    val creditIssued: String?,
)

/**
 * An already-issued invoice that still carries a cancelled enrollment's charges, with what the
 * admin may do about it ([allowedActions] depend on whether the invoice is paid).
 */
data class InvoiceToSettle(
    val invoiceId: String,
    val referenceMonth: String,
    val status: String,
    /** What the cancelled enrollment is billed on this invoice. */
    val enrollmentAmount: BigDecimal,
    val allowedActions: List<InvoiceAdjustmentAction>,
)
