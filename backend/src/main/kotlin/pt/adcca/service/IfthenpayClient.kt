package pt.adcca.service

import com.fasterxml.jackson.annotation.JsonIgnoreProperties
import com.fasterxml.jackson.annotation.JsonProperty
import com.fasterxml.jackson.module.kotlin.jacksonObjectMapper
import com.fasterxml.jackson.module.kotlin.readValue
import java.math.BigDecimal
import java.math.RoundingMode
import java.net.ConnectException
import java.net.SocketTimeoutException
import java.net.UnknownHostException
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.ZoneId
import javax.xml.XMLConstants
import javax.xml.parsers.DocumentBuilderFactory
import java.time.format.DateTimeFormatter
import org.springframework.stereotype.Component
import org.xml.sax.InputSource
import java.io.StringReader
import org.springframework.web.client.RestClient
import org.springframework.web.client.RestClientException
import org.springframework.web.client.RestClientResponseException
import org.springframework.web.client.body
import pt.adcca.config.IfthenpayProperties

/**
 * The ifthenpay call failed or answered with an error status; the message is safe to log.
 * [outcomeUnknown] when ifthenpay may have acted on it all the same (it took too long to answer, say).
 */
class IfthenpayException(
    message: String,
    cause: Throwable? = null,
    val outcomeUnknown: Boolean = false,
) : RuntimeException(message, cause)

/**
 * Thin client for the ifthenpay calls we make:
 *  - Multibanco dynamic reference (`/multibanco/reference/init`), printed in the email and PDF;
 *  - MB WAY request to the payer's phone, and its status (`/spg/payment/mbway`);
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

    /**
     * Asks [phone] (9 digits, Portuguese) to pay [amount] in the MB WAY app, and returns ifthenpay's
     * id of the request. ifthenpay posts the final result to [notificationUrl], when given.
     */
    fun requestMbway(
        orderId: String,
        amount: BigDecimal,
        phone: String,
        description: String,
        notificationUrl: String?,
    ): String {
        val body = listOfNotNull(
            "mbWayKey" to properties.mbwayKey,
            "orderId" to orderId,
            "amount" to formatAmount(amount),
            "mobileNumber" to "$PT_PREFIX#$phone",
            "description" to description.take(MAX_MB_DESCRIPTION),
            notificationUrl?.let { "notificationUrl" to it },
        ).toMap()
        val response = call("MB WAY request") {
            restClient.post()
                .uri("${properties.apiBaseUrl}/spg/payment/mbway")
                .body(body)
                .retrieve()
                .body<MbwayResponse>()
        }
        val requestId = response.requestId
        if (response.status != MBWAY_SUCCESS || requestId.isNullOrBlank()) {
            throw IfthenpayException("MB WAY request rejected: status=${response.status} message=${response.message}")
        }
        return requestId
    }

    /** How the MB WAY request [requestId] stands now. */
    fun mbwayStatus(requestId: String): MbwayStatus {
        val response = call("MB WAY status") {
            restClient.get()
                .uri(
                    "${properties.apiBaseUrl}/spg/payment/mbway/status?mbWayKey={key}&requestId={requestId}",
                    mapOf("key" to properties.mbwayKey, "requestId" to requestId),
                )
                .retrieve()
                .body<MbwayResponse>()
        }
        return MbwayStatus.of(response.status)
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

    /**
     * Lists the payments received between [from] and [to] (Lisbon time), using the backoffice key.
     * The service returns the whole ifthenpay account, other merchants' keys of ours included, so the
     * caller must match rows to its own order ids.
     */
    fun listPayments(from: LocalDateTime, to: LocalDateTime): List<ListedPayment> {
        val body = call("List of Payments") {
            restClient.get()
                .uri(
                    "${properties.paymentsListBaseUrl}/ifmbws/ifmbws.asmx/getPaymentsJsonWithSandBox" +
                        "?chavebackoffice={key}&entidade=&subentidade=&dtHrInicio={from}&dtHrFim={to}" +
                        "&referencia=&valor=&sandbox=0",
                    mapOf(
                        "key" to properties.backofficeKey,
                        "from" to from.format(LIST_FORMAT),
                        "to" to to.format(LIST_FORMAT),
                    ),
                )
                .retrieve()
                .body<String>()
        }
        return parsePayments(body)
    }

    /** The service answers with the JSON array as the text of an XML `<string>` element. */
    private fun parsePayments(xml: String): List<ListedPayment> {
        val json = try {
            val factory = DocumentBuilderFactory.newInstance().apply {
                setFeature(XMLConstants.FEATURE_SECURE_PROCESSING, true)
                setFeature("http://apache.org/xml/features/disallow-doctype-decl", true)
            }
            factory.newDocumentBuilder().parse(InputSource(StringReader(xml))).documentElement.textContent.trim()
        } catch (e: org.xml.sax.SAXException) {
            throw IfthenpayException("List of Payments: unreadable response", e)
        }
        if (json.isEmpty()) return emptyList()
        return try {
            JSON.readValue<List<ListedPaymentRow>>(json).mapNotNull { it.toListedPayment() }
        } catch (e: com.fasterxml.jackson.core.JsonProcessingException) {
            throw IfthenpayException("List of Payments: unreadable payments", e)
        }
    }

    // The cause is dropped on purpose: see the catch.
    @Suppress("SwallowedException")
    private fun <T : Any> call(what: String, block: () -> T?): T =
        try {
            block() ?: throw IfthenpayException("$what: empty response", outcomeUnknown = true)
        } catch (e: RestClientException) {
            // No cause: an I/O error's message holds the request URL, which carries the gateway or
            // backoffice key, and the log alert would email it. The kinds and status are enough.
            val status = (e as? RestClientResponseException)?.let { ", HTTP ${it.statusCode.value()}${hint(it)}" } ?: ""
            val kind = e.mostSpecificCause.javaClass.simpleName
            throw IfthenpayException(
                "$what: ifthenpay call failed (${e.javaClass.simpleName}: $kind$status)",
                outcomeUnknown = mayHaveReached(e),
            )
        }

    /** Whether ifthenpay may have acted on a call that failed: not when it refused it or was never reached. */
    private fun mayHaveReached(e: RestClientException): Boolean {
        val cause = e.mostSpecificCause
        return when {
            e is RestClientResponseException -> e.statusCode.is5xxServerError
            cause is ConnectException || cause is UnknownHostException -> false
            // Java reports a connection that never opened as the same exception as a slow answer.
            cause is SocketTimeoutException -> cause.message?.startsWith("Connect") != true
            else -> true
        }
    }

    /**
     * Who answered an error and how it starts, so a refusal tells a firewall (Cloudflare, say) from
     * ifthenpay's own service. Tags and control characters go, and so does any of our keys, in case
     * the page echoes the request URL.
     */
    private fun hint(e: RestClientResponseException): String {
        val server = e.responseHeaders?.getFirst("Server")?.let(::clean)?.take(MAX_HINT_SERVER)
        val text = clean(e.responseBodyAsString.replace(TAGS, " ")).take(MAX_HINT_BODY)
        return buildString {
            if (!server.isNullOrBlank()) append(", server=").append(server)
            if (text.isNotBlank()) append(", reply=\"").append(text).append('"')
        }
    }

    private fun clean(text: String): String {
        val plain = text.replace(CONTROL, " ").replace(SPACES, " ").trim()
        return listOf(properties.backofficeKey, properties.gatewayKey, properties.mbKey, properties.mbwayKey)
            .filter { it.isNotBlank() }
            .fold(plain) { acc, key -> acc.replace(key, "***") }
    }

    private fun formatAmount(amount: BigDecimal): String = amount.setScale(2, RoundingMode.HALF_UP).toPlainString()

    private companion object {
        val LIST_FORMAT: DateTimeFormatter = DateTimeFormatter.ofPattern("dd-MM-yyyy HH:mm:ss")
        val JSON = jacksonObjectMapper()
        const val SUCCESS_STATUS = "0"
        const val MBWAY_SUCCESS = "000"
        const val PT_PREFIX = "351"
        const val MBWAY_METHOD = "2"
        const val MAX_MB_DESCRIPTION = 100
        const val MAX_LINK_DESCRIPTION = 200
        const val MAX_HINT_SERVER = 40
        const val MAX_HINT_BODY = 120
        val TAGS = Regex("<[^>]*>")
        val CONTROL = Regex("\\p{Cntrl}")
        val SPACES = Regex("\\s+")
    }
}

data class MultibancoReference(val entity: String, val reference: String, val requestId: String?)

/** How an MB WAY request stands, from ifthenpay's status codes. */
enum class MbwayStatus {
    WAITING,
    PAID,
    REFUSED,
    EXPIRED,

    /** The bank or MB WAY turned it down, not the payer. */
    FAILED,
    ;

    companion object {
        /** An unknown code counts as still waiting: the request then ends by itself or is settled later. */
        fun of(code: String?): MbwayStatus = when (code?.trim()) {
            "000" -> PAID
            "020" -> REFUSED
            "101" -> EXPIRED
            "122", "999" -> FAILED
            else -> WAITING
        }
    }
}

data class MbwayPayByLink(val url: String, val pinCode: String?)

@JsonIgnoreProperties(ignoreUnknown = true)
data class MultibancoReferenceResponse(
    @JsonProperty("Status") val status: String? = null,
    @JsonProperty("Message") val message: String? = null,
    @JsonProperty("Entity") val entity: String? = null,
    @JsonProperty("Reference") val reference: String? = null,
    @JsonProperty("RequestId") val requestId: String? = null,
)

/** Answers both the MB WAY request and its status. */
@JsonIgnoreProperties(ignoreUnknown = true)
data class MbwayResponse(
    @JsonProperty("Status") val status: String? = null,
    @JsonProperty("Message") val message: String? = null,
    @JsonProperty("RequestId") val requestId: String? = null,
)

@JsonIgnoreProperties(ignoreUnknown = true)
data class PinpayResponse(
    @JsonProperty("PinCode") val pinCode: String? = null,
    @JsonProperty("PinpayUrl") val pinpayUrl: String? = null,
    @JsonProperty("RedirectUrl") val redirectUrl: String? = null,
)

/** One payment from the List of Payments, reduced to what reconciliation needs. */
data class ListedPayment(
    /** `MB` or `MBWAY`. */
    val entity: String,
    val reference: String?,
    val amount: BigDecimal,
    /** Our order id (the `orderId` we sent when creating the reference or link). */
    val orderId: String,
    val paidAt: java.time.Instant?,
)

@JsonIgnoreProperties(ignoreUnknown = true)
internal data class ListedPaymentRow(
    @JsonProperty("Entidade") val entity: String? = null,
    @JsonProperty("Referencia") val reference: String? = null,
    @JsonProperty("Valor") val amount: String? = null,
    @JsonProperty("Id") val id: String? = null,
    @JsonProperty("DtHrPagamento") val paidAt: String? = null,
) {
    /** Null for a row we cannot use (no id or no readable amount). */
    fun toListedPayment(): ListedPayment? {
        val orderId = id?.trim()?.takeIf { it.isNotEmpty() } ?: return null
        val value = parseAmount(amount) ?: return null
        return ListedPayment(
            entity = entity.orEmpty().trim().uppercase(),
            reference = reference?.trim(),
            amount = value,
            orderId = orderId,
            paidAt = paidAt?.let(::parseDate),
        )
    }

    private fun parseAmount(raw: String?): BigDecimal? {
        val text = raw?.trim().orEmpty()
        // "43,5" or "58"; a thousands point ("1.043,5") is dropped when a decimal comma is present.
        val normalised = if (text.contains(',')) text.replace(".", "").replace(',', '.') else text
        return normalised.toBigDecimalOrNull()
    }

    private fun parseDate(raw: String): java.time.Instant? =
        try {
            LocalDateTime.parse(raw.trim(), DATE_FORMAT).atZone(ZoneId.of("Europe/Lisbon")).toInstant()
        } catch (e: java.time.format.DateTimeParseException) {
            null
        }

    private companion object {
        val DATE_FORMAT: DateTimeFormatter = DateTimeFormatter.ofPattern("dd-MM-yyyy HH:mm:ss")
    }
}
