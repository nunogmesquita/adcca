package pt.adcca.config

import jakarta.servlet.http.HttpServletRequest
import net.logstash.logback.argument.StructuredArguments.kv
import org.slf4j.LoggerFactory
import pt.adcca.service.trimToNull

/** Security-relevant events; the name is the value of the `security_event` log field. */
enum class SecurityEvent {
    AUTH_FAILED,
    ACCESS_DENIED,
    OTP_WRONG_CODE,
    OTP_LOCKED,
    RATE_LIMITED,
    WEBHOOK_BAD_KEY,
    WEBHOOK_BAD_SIGNATURE,
}

/**
 * One WARN line per security event, carrying a top-level `security_event` field in the prod JSON
 * logs. The AdccaBackend stack counts these lines (metric filter `{ $.security_event = "*" }`) and
 * alarms on bursts, so the field name is a contract with the infrastructure. Emails go through
 * `maskEmail`; client IPs are kept as they are, since they are what an investigation needs.
 */
object SecurityEventLog {

    private val log = LoggerFactory.getLogger("pt.adcca.security")

    fun warn(event: SecurityEvent, detail: String, vararg args: Any?) {
        log.warn("{} $detail", kv(FIELD, event.name), *args)
    }

    /** Same `security_event` line at INFO, for events that are expected noise (e.g. anonymous scanner probes). */
    fun info(event: SecurityEvent, detail: String, vararg args: Any?) {
        log.info("{} $detail", kv(FIELD, event.name), *args)
    }

    /** The caller's IP: Cloudflare's CF-Connecting-IP behind the proxy, else the socket address. */
    fun clientIp(request: HttpServletRequest): String =
        request.getHeader(CLIENT_IP_HEADER).trimToNull() ?: request.remoteAddr

    /** The request's path as it may be logged: the private token of a payment or order link is left out. */
    fun pathOf(request: HttpServletRequest): String = PRIVATE_LINK.replace(request.requestURI, "$1***")

    const val FIELD = "security_event"
    private const val CLIENT_IP_HEADER = "CF-Connecting-IP"
    private val PRIVATE_LINK = Regex("(/api/v1/(?:pay|shop/orders)/)[^/]+")
}
