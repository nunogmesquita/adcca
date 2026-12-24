package pt.adcca.service

import jakarta.persistence.EntityManager
import java.math.BigDecimal
import java.math.RoundingMode
import java.time.Clock
import java.time.Instant
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.error.BadRequestException
import pt.adcca.model.CampRefund
import pt.adcca.model.CampRefundSource
import pt.adcca.model.FeriasDesportivasEnrollment
import pt.adcca.model.IfthenpayTransaction
import pt.adcca.model.Invoice
import pt.adcca.model.InvoiceStatus
import pt.adcca.model.PaymentMethod
import pt.adcca.model.ShopOrder
import pt.adcca.model.TransactionStatus
import pt.adcca.repository.CampRefundRepository
import pt.adcca.repository.IfthenpayTransactionRepository
import pt.adcca.repository.InvoiceRepository
import pt.adcca.repository.ShopOrderRepository

enum class SettlementOutcome {
    /** The invoice or Loja order was marked paid by this payment. */
    PAID,

    /** The payment could not settle it: the amount went to the parent's credit, or is owed back. */
    CREDITED,

    /** Nothing to do: a replay of a payment already handled, or a refund notice. */
    IGNORED,
}

/** What a payment did, and to which [invoice] or [shopOrder]; both null when it was none of ours. */
data class SettlementResult(
    val invoice: Invoice?,
    val outcome: SettlementOutcome,
    val shopOrder: ShopOrder? = null,
) {
    /** What was paid, as the logs name it. */
    val target: String
        get() = shopOrder?.let { "Loja order ${it.orderNumber}" } ?: "invoice ${invoice?.id}"

    val newlyPaid: Boolean get() = outcome == SettlementOutcome.PAID
}

/**
 * Applies a confirmed ifthenpay payment to the invoice or Loja order it was issued for
 * ([ShopOrderSettlement]). Shared by every way we learn of a payment, so all settle it identically.
 *
 * The invoice row is locked first, so concurrent payments for one invoice run one at a time, and
 * the instrument is re-read under that lock. A payment settles the invoice when the invoice is
 * still open and the instrument's amount is still what the invoice charges; this deliberately
 * includes a reference that was replaced by a newer one with the same amount, because the parent
 * did pay the debt. Anything else (invoice already paid or cancelled, or an older amount) becomes
 * parent credit and is flagged to the club, so money is never lost.
 */
@Service
class PaymentSettlementService(
    private val transactionRepository: IfthenpayTransactionRepository,
    private val invoiceRepository: InvoiceRepository,
    private val failureRecorder: IfthenpayFailureRecorder,
    private val receiptNumberService: ReceiptNumberService,
    private val parentCreditService: ParentCreditService,
    private val emailService: EmailService,
    private val entityManager: EntityManager,
    private val feriasRefundRepository: CampRefundRepository,
    private val clock: Clock,
    private val shopOrderRepository: ShopOrderRepository,
    private val shopOrderSettlement: ShopOrderSettlement,
) {

    private val log = LoggerFactory.getLogger(PaymentSettlementService::class.java)

    /**
     * @param orderId the order id ifthenpay reports (identifies the instrument)
     * @param reportedAmount the amount ifthenpay says was paid; negative means a refund
     * @param paidAt when ifthenpay says it was paid; defaults to now
     * @param requestId ifthenpay's reference for the payment, kept on the instrument; for a Multibanco
     *   reference it must be the one issued with it
     * @throws BadRequestException when the order id is unknown or the amount does not match
     */
    @Transactional
    fun settle(orderId: String, reportedAmount: BigDecimal, paidAt: Instant?, requestId: String?): SettlementResult {
        val instrument = transactionRepository.findByOrderId(orderId) ?: throw BadRequestException(INVALID_CALLBACK)

        if (reportedAmount.signum() < 0) {
            // A refund notice. We refund by hand in the ifthenpay backoffice and keep our records as they are.
            log.warn("ifthenpay refund notice for orderId={} amount={}; no action taken", orderId, reportedAmount)
            return SettlementResult(instrument.invoice, SettlementOutcome.IGNORED, instrument.shopOrder)
        }
        if (reportedAmount.compareTo(instrument.amount) != 0) {
            log.error(
                "Payment amount mismatch for orderId={}: reported={}, issued={}",
                orderId,
                reportedAmount,
                instrument.amount,
            )
            // Own transaction, so the FAILED marker survives the rollback caused by the exception.
            failureRecorder.markFailed(orderId)
            throw BadRequestException(INVALID_CALLBACK)
        }
        if (!requestIdMatches(instrument, requestId)) {
            // Not recorded as FAILED: the instrument may still be paid for real.
            log.error(
                "Payment requestId mismatch for orderId={}: reported={}, issued={}",
                orderId,
                requestId,
                instrument.requestId,
            )
            throw BadRequestException(INVALID_CALLBACK)
        }

        val shopOrder = instrument.shopOrder?.let { shopOrderRepository.findByIdForUpdate(it.id!!) }
        val invoice = instrument.invoice?.let { invoiceRepository.findByIdForUpdate(it.id!!) }
        if (invoice == null && shopOrder == null) throw BadRequestException(INVALID_CALLBACK)
        // Another callback may have settled this instrument while we waited for the lock.
        entityManager.refresh(instrument)

        if (instrument.status == TransactionStatus.PAID || instrument.status == TransactionStatus.CREDITED) {
            log.info("Payment replay ignored for already-settled orderId={}", orderId)
            return SettlementResult(invoice, SettlementOutcome.IGNORED, shopOrder)
        }

        instrument.paidAt = paidAt ?: clock.instant()
        instrument.requestId = requestId ?: instrument.requestId

        return if (shopOrder != null) {
            SettlementResult(null, shopOrderSettlement.apply(shopOrder, instrument), shopOrder)
        } else {
            settleInvoice(invoice!!, instrument)
        }
    }

    private fun settleInvoice(invoice: Invoice, instrument: IfthenpayTransaction): SettlementResult {
        val problem = whyInvoiceCannotTakeIt(invoice, instrument)
        return if (problem == null) {
            markPaid(invoice, instrument)
        } else {
            creditInstead(invoice, instrument, problem)
        }
    }

    /**
     * A Multibanco reference carries the request id ifthenpay returned when it was created, and the
     * callback echoes it. Requiring it means the anti-phishing key alone (which travels in the
     * callback URL) is not enough to mark a reference paid; the same goes for a direct MB WAY request.
     * MB WAY links have no request id.
     */
    private fun requestIdMatches(instrument: IfthenpayTransaction, requestId: String?): Boolean =
        instrument.method == PaymentMethod.MBWAY_LINK || instrument.requestId == null ||
            instrument.requestId == requestId

    private fun whyInvoiceCannotTakeIt(invoice: Invoice, instrument: IfthenpayTransaction): String? = when {
        invoice.status == InvoiceStatus.PAID -> "a fatura já estava paga"
        invoice.status == InvoiceStatus.CANCELLED -> "a fatura foi anulada"
        invoice.status != InvoiceStatus.SENT && invoice.status != InvoiceStatus.OVERDUE ->
            "a fatura não estava em cobrança"
        instrument.amount.compareTo(invoice.netAmount) != 0 -> "o valor da fatura mudou entretanto"
        else -> null
    }

    private fun markPaid(invoice: Invoice, instrument: IfthenpayTransaction): SettlementResult {
        instrument.status = TransactionStatus.PAID
        transactionRepository.save(instrument)

        // Whatever else was payable for this invoice is now moot.
        transactionRepository.findAllByInvoiceIdAndStatus(invoice.id!!, TransactionStatus.PENDING)
            .filter { it.id != instrument.id }
            .forEach {
                it.status = TransactionStatus.SUPERSEDED
                transactionRepository.save(it)
            }

        invoice.status = InvoiceStatus.PAID
        invoice.paidAt = instrument.paidAt
        // Same transaction as the PAID transition: never a paid invoice without a receipt number.
        receiptNumberService.assign(invoice)
        EquipmentOrderBilling.markPaid(invoice)
        log.info("Invoice {} paid via {} (orderId={})", invoice.id, instrument.method, instrument.orderId)
        return SettlementResult(invoice, SettlementOutcome.PAID)
    }

    private fun creditInstead(invoice: Invoice, instrument: IfthenpayTransaction, reason: String): SettlementResult {
        instrument.status = TransactionStatus.CREDITED
        transactionRepository.save(instrument)

        // Férias money never becomes account credit: the club owes it back by hand, to each child
        // on a joint sibling invoice for their own share.
        val feriasShares = feriasShares(invoice, instrument.amount)
        if (feriasShares.isNotEmpty()) {
            feriasShares.forEach { (booking, share) ->
                feriasRefundRepository.save(
                    CampRefund(
                        feriasEnrollment = booking,
                        source = CampRefundSource.SUPERSEDED_PAYMENT,
                        amount = share,
                        reason = "Pagamento ${instrument.method} ${instrument.orderId} sem efeito: $reason",
                    ),
                )
            }
            log.warn(
                "Payment on orderId={} could not settle Férias invoice {} ({}); {} owed back by hand",
                instrument.orderId,
                invoice.id,
                reason,
                instrument.amount,
            )
            return SettlementResult(invoice, SettlementOutcome.CREDITED)
        }

        parentCreditService.addCredit(
            parentId = invoice.parent.id!!,
            amount = instrument.amount,
            reason = "Pagamento ${instrument.method} ${instrument.orderId} " +
                "da fatura ${invoice.referenceMonth}: $reason",
        )
        log.warn(
            "Payment on orderId={} could not settle invoice {} ({}); {} added to parent credit",
            instrument.orderId,
            invoice.id,
            reason,
            instrument.amount,
        )
        emailService.sendPaymentCredited(
            invoice = invoice,
            parent = invoice.parent,
            amount = instrument.amount,
            method = instrument.method.name,
            orderId = instrument.orderId,
            reason = reason,
        )
        return SettlementResult(invoice, SettlementOutcome.CREDITED)
    }

    /**
     * [amount] split across the invoice's Férias bookings in proportion to what each one's lines
     * bill, rounded to the cent; the last booking takes what rounding leaves. Empty when the invoice
     * bills no Férias booking.
     */
    private fun feriasShares(
        invoice: Invoice,
        amount: BigDecimal,
    ): List<Pair<FeriasDesportivasEnrollment, BigDecimal>> {
        val billed = invoice.lineItems
            .filter { it.feriasDesportivasEnrollment != null }
            .groupBy { it.feriasDesportivasEnrollment!! }
            .mapValues { (_, lines) -> lines.sumOf { it.netAmount } }
            .toList()
        if (billed.size <= 1) return billed.map { (booking, _) -> booking to amount }
        val total = billed.sumOf { it.second }
        var left = amount
        return billed.mapIndexed { index, (booking, net) ->
            val share = when {
                index == billed.lastIndex -> left
                total.signum() == 0 -> amount.divide(BigDecimal(billed.size), 2, RoundingMode.DOWN)
                else -> amount.multiply(net).divide(total, 2, RoundingMode.HALF_UP)
            }
            left = left.subtract(share)
            booking to share
        }
    }

    companion object {
        /** Single generic rejection message: details go to the log, never back to the caller. */
        const val INVALID_CALLBACK = "Invalid payment callback"
    }
}
