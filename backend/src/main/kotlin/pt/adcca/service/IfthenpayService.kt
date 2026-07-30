package pt.adcca.service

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
import pt.adcca.model.TransactionStatus
import pt.adcca.repository.IfthenpayTransactionRepository

@Service
class IfthenpayService(
    private val properties: IfthenpayProperties,
    private val transactionRepository: IfthenpayTransactionRepository,
    private val restClient: RestClient,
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
            payLinkUrl = payLinkUrl,
            status = TransactionStatus.PENDING,
        )
        transactionRepository.save(transaction)

        return payLinkUrl
    }

    /**
     * Validates an incoming webhook callback from ifthenpay.
     * Returns the transaction if valid, throws otherwise.
     */
    @Transactional
    fun validateWebhook(
        amount: String,
        orderId: String,
        transactionId: String,
        antiPhishingKey: String,
    ): IfthenpayTransaction {
        if (antiPhishingKey != properties.antiPhishingKey) {
            throw BadRequestException("Invalid anti-phishing key")
        }

        val transaction = transactionRepository.findByOrderId(orderId)
            ?: throw BadRequestException("Transaction not found for orderId: $orderId")

        log.info("Webhook received: orderId={}, amount={}, txnId={}", orderId, amount, transactionId)
        transaction.transactionId = transactionId
        transaction.status = TransactionStatus.PAID
        return transactionRepository.save(transaction)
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
    }
}

data class PayByLinkResponse(
    val paymentUrl: String? = null,
    val pin: String? = null,
    val requestId: String? = null,
    val status: String? = null,
)
