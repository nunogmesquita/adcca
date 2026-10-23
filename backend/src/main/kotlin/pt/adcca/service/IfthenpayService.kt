package pt.adcca.service

import java.math.BigDecimal
import java.security.MessageDigest
import java.time.Instant
import java.time.LocalDateTime
import java.time.format.DateTimeFormatter
import java.time.format.DateTimeParseException
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Service
import pt.adcca.config.BusinessTime
import pt.adcca.config.IfthenpayProperties
import pt.adcca.config.SecurityEvent
import pt.adcca.config.SecurityEventLog
import pt.adcca.error.BadRequestException

/**
 * Entry point for ifthenpay payment callbacks: authenticates the call and parses its parameters,
 * then hands the payment to [PaymentSettlementService].
 *
 * A callback is acknowledged (HTTP 200) once the payment is handled, including replays and refund
 * notices, because anything else makes ifthenpay retry up to 13 times. It is rejected (HTTP 400)
 * for a wrong key, an unknown order id or an amount that differs from what was issued.
 */
@Service
class IfthenpayService(
    private val properties: IfthenpayProperties,
    private val settlementService: PaymentSettlementService,
) {

    private val log = LoggerFactory.getLogger(IfthenpayService::class.java)

    /**
     * @param paymentDatetime ifthenpay's `dd-MM-yyyy HH:mm:ss` timestamp in Lisbon time; ignored when
     *   missing or unparseable (the payment is then dated now)
     */
    fun processWebhook(
        antiPhishingKey: String,
        orderId: String,
        amount: String,
        requestId: String?,
        paymentDatetime: String?,
        paymentMethod: String?,
    ): SettlementResult {
        requireAuthenticCallback(antiPhishingKey)

        val reportedAmount = parseAmount(amount) ?: throw BadRequestException(PaymentSettlementService.INVALID_CALLBACK)
        log.info(
            "ifthenpay callback: orderId={}, amount={}, requestId={}, method={}",
            orderId,
            reportedAmount,
            requestId,
            paymentMethod,
        )
        return settlementService.settle(orderId, reportedAmount, parseDatetime(paymentDatetime), requestId)
    }

    /**
     * Rejects callbacks while the integration is disabled (there are no legitimate ones then, and
     * the configured key may still be the placeholder) or when the anti-phishing key differs. The
     * key is compared in constant time so response timing doesn't reveal how much of it matched.
     */
    private fun requireAuthenticCallback(antiPhishingKey: String) {
        if (!properties.enabled) {
            throw BadRequestException(PaymentSettlementService.INVALID_CALLBACK)
        }
        val keyMatches = MessageDigest.isEqual(
            antiPhishingKey.toByteArray(Charsets.UTF_8),
            properties.antiPhishingKey.toByteArray(Charsets.UTF_8),
        )
        if (!keyMatches) {
            SecurityEventLog.warn(SecurityEvent.WEBHOOK_BAD_KEY, "ifthenpay callback with a wrong anti-phishing key")
            throw BadRequestException(PaymentSettlementService.INVALID_CALLBACK)
        }
    }

    /** ifthenpay formats decimals with a point, but a comma is accepted too. */
    private fun parseAmount(amount: String): BigDecimal? =
        try {
            BigDecimal(amount.trim().replace(',', '.'))
        } catch (e: NumberFormatException) {
            log.warn("Unparseable callback amount '{}': {}", amount, e.message)
            null
        }

    private fun parseDatetime(value: String?): Instant? =
        value?.takeIf { it.isNotBlank() }?.let {
            try {
                LocalDateTime.parse(it.trim(), DATETIME_FORMAT).atZone(BusinessTime.ZONE_ID).toInstant()
            } catch (e: DateTimeParseException) {
                log.warn("Unparseable callback payment_datetime '{}': {}", it, e.message)
                null
            }
        }

    private companion object {
        val DATETIME_FORMAT: DateTimeFormatter = DateTimeFormatter.ofPattern("dd-MM-yyyy HH:mm:ss")
    }
}
