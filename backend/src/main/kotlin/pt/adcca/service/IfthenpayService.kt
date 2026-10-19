package pt.adcca.service

import java.math.BigDecimal
import java.security.MessageDigest
import java.time.Instant
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import org.springframework.web.client.RestClient
import org.springframework.web.client.RestClientException
import org.springframework.web.client.body
import pt.adcca.config.IfthenpayProperties
import pt.adcca.error.BadRequestException
import pt.adcca.model.IfthenpayTransaction
import pt.adcca.model.Invoice
import pt.adcca.model.InvoiceStatus
import pt.adcca.model.TransactionStatus
import pt.adcca.repository.IfthenpayTransactionRepository

@Service
class IfthenpayService(
    private val properties: IfthenpayProperties,
    private val transactionRepository: IfthenpayTransactionRepository,
    private val restClient: RestClient,
    private val failureRecorder: IfthenpayFailureRecorder,
    private val receiptNumberService: ReceiptNumberService,
    private val emailService: EmailService,
) {

    private val log = LoggerFactory.getLogger(IfthenpayService::class.java)

    /**
     * Creates a Pay By Link payment for the given invoice.
     * Returns the payment URL, or null if ifthenpay is disabled.
     */
    @Transactional
    fun createPayByLink(invoice: Invoice): String? {
        if (!properties.enabled) {
            log.debug("ifthenpay disabled, skipping Pay By Link for invoice {}", invoice.id)
            return null
        }

        val orderId = invoice.id.toString().take(MAX_ORDER_ID_LENGTH)
        val amount = invoice.netAmount.toPlainString()
        val description = "ADCCA - Pagamento ${invoice.referenceMonth}"

        val response = callCreatePayByLink(orderId, amount, description)
        val payLinkUrl = response?.paymentUrl

        if (payLinkUrl == null) {
            log.error("Failed to create Pay By Link for invoice {}", invoice.id)
            return null
        }

        val transaction = IfthenpayTransaction(
            invoice = invoice,
            orderId = orderId,
            amount = invoice.netAmount,
            payLinkUrl = payLinkUrl,
            status = TransactionStatus.PENDING,
        )
        transactionRepository.save(transaction)

        return payLinkUrl
    }

    /**
     * Processes an incoming payment webhook callback from ifthenpay atomically.
     *
     * Validation, idempotency and invoice completion all happen in this single transaction so a
     * replayed or tampered callback cannot double-process a payment:
     *  - rejects an invalid anti-phishing key
     *  - rejects an unknown orderId
     *  - rejects a reported amount that does not match the invoice net amount
     *  - is idempotent: a callback for an already-PAID transaction is a no-op (returns
     *    [WebhookResult.newlyPaid] = false so the caller skips re-sending the receipt)
     *
     * @return the affected invoice and whether this call transitioned it to PAID.
     */
    @Transactional
    fun processWebhook(
        amount: String,
        orderId: String,
        transactionId: String,
        antiPhishingKey: String,
    ): WebhookResult {
        requireAuthenticCallback(antiPhishingKey)

        val transaction = transactionRepository.findByOrderId(orderId)
            ?: throw BadRequestException(INVALID_CALLBACK)

        val invoice = transaction.invoice

        // A payment that lands on an already-cancelled invoice must be acknowledged (so ifthenpay
        // stops retrying) but must NOT mark the invoice paid or allocate a receipt. We flag it for
        // admin follow-up, restore any credit the cancellation had already given back is left intact,
        // and notify the parent. Handled before idempotency since a cancelled invoice was never PAID.
        if (invoice.status == InvoiceStatus.CANCELLED) {
            return handlePaymentOnCancelled(transaction, invoice, orderId)
        }

        // Idempotency: a replayed callback for an already-settled transaction must not re-pay or
        // re-notify. Treat it as a successful no-op.
        if (transaction.status == TransactionStatus.PAID) {
            log.info("Webhook replay ignored for already-PAID orderId={}", orderId)
            return WebhookResult(invoice = invoice, newlyPaid = false)
        }

        // Never trust the caller's amount: it must match exactly what was billed.
        val reportedAmount = parseAmount(amount)
            ?: throw BadRequestException(INVALID_CALLBACK)
        if (reportedAmount.compareTo(invoice.netAmount) != 0) {
            log.warn(
                "Webhook amount mismatch for orderId={}: reported={}, expected={}",
                orderId,
                reportedAmount,
                invoice.netAmount,
            )
            // Persist the FAILED marker in its own transaction so the audit trail survives the
            // rollback triggered by the exception below.
            failureRecorder.markFailed(orderId)
            throw BadRequestException(INVALID_CALLBACK)
        }

        log.info("Webhook accepted: orderId={}, amount={}, txnId={}", orderId, amount, transactionId)
        transaction.transactionId = transactionId
        transaction.status = TransactionStatus.PAID
        transactionRepository.save(transaction)

        invoice.status = InvoiceStatus.PAID
        invoice.paidAt = Instant.now()
        // Allocate the legal receipt number in the same transaction as the PAID transition so the
        // number and the paid state commit together (never a paid invoice without a receipt no.).
        receiptNumberService.assign(invoice)

        return WebhookResult(invoice = invoice, newlyPaid = true)
    }

    /**
     * Records a payment callback received for an already-cancelled invoice. Flags the transaction as
     * [TransactionStatus.PAID_ON_CANCELLED] for admin follow-up (a real payment may need refunding),
     * does NOT mark the invoice paid and does NOT allocate a receipt number, and notifies the parent
     * via the standard cancellation email. Returns [WebhookResult.newlyPaid] = false so the caller
     * still 200-acks but skips the receipt.
     */
    private fun handlePaymentOnCancelled(
        transaction: IfthenpayTransaction,
        invoice: Invoice,
        orderId: String,
    ): WebhookResult {
        // Replays of a callback already flagged must not re-notify the parent.
        if (transaction.status == TransactionStatus.PAID_ON_CANCELLED) {
            log.info("Webhook replay ignored for already-flagged PAID_ON_CANCELLED orderId={}", orderId)
            return WebhookResult(invoice = invoice, newlyPaid = false)
        }
        log.warn(
            "Payment callback on CANCELLED invoice {} (orderId={}) — flagging for admin follow-up, not marking paid",
            invoice.id,
            orderId,
        )
        transaction.status = TransactionStatus.PAID_ON_CANCELLED
        transactionRepository.save(transaction)
        emailService.sendInvoiceCancelled(invoice, invoice.parent)
        return WebhookResult(invoice = invoice, newlyPaid = false)
    }

    /**
     * Rejects callbacks while the integration is disabled (there are no legitimate ones then, and
     * the configured key may still be the placeholder) or when the anti-phishing key differs. The
     * key is compared in constant time so response timing doesn't reveal how much of it matched.
     */
    private fun requireAuthenticCallback(antiPhishingKey: String) {
        if (!properties.enabled) {
            throw BadRequestException(INVALID_CALLBACK)
        }
        val keyMatches = MessageDigest.isEqual(
            antiPhishingKey.toByteArray(Charsets.UTF_8),
            properties.antiPhishingKey.toByteArray(Charsets.UTF_8),
        )
        if (!keyMatches) {
            throw BadRequestException(INVALID_CALLBACK)
        }
    }

    private fun parseAmount(amount: String): BigDecimal? =
        try {
            BigDecimal(amount.trim())
        } catch (e: NumberFormatException) {
            log.warn("Unparseable webhook amount '{}': {}", amount, e.message)
            null
        }

    private fun callCreatePayByLink(
        orderId: String,
        amount: String,
        description: String,
    ): PayByLinkResponse? {
        return try {
            val url = "${properties.apiBaseUrl}/gateway/paybylink"

            val body = mapOf(
                "gatewayKey" to properties.gatewayKey,
                "orderId" to orderId,
                "amount" to amount,
                "description" to description,
                "lang" to "pt",
                "successUrl" to properties.successUrl,
                "errorUrl" to properties.errorUrl,
                "cancelUrl" to properties.cancelUrl,
            )

            restClient.post()
                .uri(url)
                .body(body)
                .retrieve()
                .body<PayByLinkResponse>()
        } catch (e: RestClientException) {
            log.error("ifthenpay API call failed: {}", e.message, e)
            null
        }
    }

    companion object {
        private const val MAX_ORDER_ID_LENGTH = 15

        /** Single generic rejection message: details go to the log, never back to the caller. */
        private const val INVALID_CALLBACK = "Invalid payment callback"
    }
}

@com.fasterxml.jackson.annotation.JsonIgnoreProperties(ignoreUnknown = true)
data class PayByLinkResponse(
    val paymentUrl: String? = null,
)

/**
 * Outcome of processing a payment webhook.
 * @param newlyPaid true only when this call transitioned the invoice to PAID (false on replay),
 *                   so the caller sends the receipt exactly once.
 */
data class WebhookResult(
    val invoice: Invoice,
    val newlyPaid: Boolean,
)
