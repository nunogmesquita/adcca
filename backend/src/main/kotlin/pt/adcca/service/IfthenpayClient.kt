package pt.adcca.service

import com.fasterxml.jackson.annotation.JsonIgnoreProperties
import com.fasterxml.jackson.annotation.JsonProperty
import java.math.BigDecimal
import java.math.RoundingMode
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import org.springframework.stereotype.Component
import org.springframework.web.client.RestClient
import org.springframework.web.client.RestClientException
import org.springframework.web.client.body
import pt.adcca.config.IfthenpayProperties

/** The ifthenpay call failed or answered with an error status; the message is safe to log. */
class IfthenpayException(message: String, cause: Throwable? = null) : RuntimeException(message, cause)

/**
 * Thin client for the two ifthenpay calls we make:
 *  - Multibanco dynamic reference (`/multibanco/reference/init`), printed in the email and PDF;
 *  - Pay By Link (`/gateway/pinpay/{gatewayKey}`), restricted to MB WAY.
 *
 * Request and response shapes were confirmed against the live API; see the contract tests.
 * Keys are never logged. Any failure surfaces as [IfthenpayException].
 */
@Component
class IfthenpayClient(
    private val properties: IfthenpayProperties,
    private val restClient: RestClient,
) {

    /**
     * Creates a Multibanco reference valid for [expiryDays] days from today. ifthenpay treats the
     * last day as still payable, so pass the number of days between today and the last payable
     * day (not one more).
     */
    fun createMultibancoReference(
        orderId: String,
        amount: BigDecimal,
        description: String,
        expiryDays: Long,
    ): MultibancoReference {
        val body = mapOf(
            "mbKey" to properties.mbKey,
            "orderId" to orderId,
            "amount" to formatAmount(amount),
            "description" to description.take(MAX_MB_DESCRIPTION),
            "expiryDays" to expiryDays.toString(),
        )
        val response = call("Multibanco reference") {
            restClient.post()
                .uri("${properties.apiBaseUrl}/multibanco/reference/init")
                .body(body)
                .retrieve()
                .body<MultibancoReferenceResponse>()
        }
        val entity = response.entity
        val reference = response.reference
        if (response.status != SUCCESS_STATUS || entity == null || reference == null) {
            throw IfthenpayException(
                "Multibanco reference rejected: status=${response.status} message=${response.message}",
            )
        }
        return MultibancoReference(entity = entity, reference = reference, requestId = response.requestId)
    }

    /** Creates a Pay By Link for [amount] restricted to MB WAY, payable until [validUntil]. */
    fun createMbwayPayByLink(
        orderId: String,
        amount: BigDecimal,
        description: String,
        validUntil: LocalDate,
    ): MbwayPayByLink {
        val body = mapOf(
            "id" to orderId,
            "amount" to formatAmount(amount),
            "description" to description.take(MAX_LINK_DESCRIPTION),
            "lang" to "pt",
            "expiredate" to validUntil.format(DateTimeFormatter.BASIC_ISO_DATE),
            // The gateway key is dynamic, so the account to charge must be named explicitly.
            "accounts" to "MBWAY|${properties.mbwayKey}",
            "selected_method" to MBWAY_METHOD,
            "success_url" to properties.successUrl,
            "error_url" to properties.errorUrl,
            "cancel_url" to properties.cancelUrl,
        )
        val response = call("Pay By Link") {
            restClient.post()
                .uri("${properties.apiBaseUrl}/gateway/pinpay/${properties.gatewayKey}")
                .body(body)
                .retrieve()
                .body<PinpayResponse>()
        }
        val url = response.redirectUrl ?: response.pinpayUrl
            ?: throw IfthenpayException("Pay By Link response had no link")
        return MbwayPayByLink(url = url, pinCode = response.pinCode)
    }

    private fun <T : Any> call(what: String, block: () -> T?): T =
        try {
            block() ?: throw IfthenpayException("$what: empty response")
        } catch (e: RestClientException) {
            // Message only: the request URL for Pay By Link contains the gateway key.
            throw IfthenpayException("$what: ifthenpay call failed (${e.javaClass.simpleName})", e)
        }

    private fun formatAmount(amount: BigDecimal): String = amount.setScale(2, RoundingMode.HALF_UP).toPlainString()

    private companion object {
        const val SUCCESS_STATUS = "0"
        const val MBWAY_METHOD = "2"
        const val MAX_MB_DESCRIPTION = 100
        const val MAX_LINK_DESCRIPTION = 200
    }
}

data class MultibancoReference(val entity: String, val reference: String, val requestId: String?)

data class MbwayPayByLink(val url: String, val pinCode: String?)

@JsonIgnoreProperties(ignoreUnknown = true)
data class MultibancoReferenceResponse(
    @JsonProperty("Status") val status: String? = null,
    @JsonProperty("Message") val message: String? = null,
    @JsonProperty("Entity") val entity: String? = null,
    @JsonProperty("Reference") val reference: String? = null,
    @JsonProperty("RequestId") val requestId: String? = null,
)

@JsonIgnoreProperties(ignoreUnknown = true)
data class PinpayResponse(
    @JsonProperty("PinCode") val pinCode: String? = null,
    @JsonProperty("PinpayUrl") val pinpayUrl: String? = null,
    @JsonProperty("RedirectUrl") val redirectUrl: String? = null,
)
