package pt.adcca.service

import org.slf4j.LoggerFactory
import org.springframework.stereotype.Service
import pt.adcca.controller.dto.ClientErrorRequest

/**
 * Turns a crash reported by the browser into one WARN log line, so frontend failures show up in
 * CloudWatch (the daily WARN digest and the dashboard) without a third-party error tracker.
 *
 * WARN, not ERROR: a broken browser extension on one parent's machine must not page the maintainer
 * through the ERROR alarm. The reporter is public and unauthenticated, so every field is untrusted:
 * control characters are removed, e-mail addresses masked and identifiers dropped from the route.
 */
@Service
class ClientErrorService {

    private val log = LoggerFactory.getLogger(ClientErrorService::class.java)

    fun report(request: ClientErrorRequest, userAgent: String?) {
        log.warn(
            "{} {} (source={}, path={}, ua={}) stack: {}",
            CLIENT_ERROR_MARKER,
            clean(request.message, MESSAGE_LIMIT),
            request.source ?: "unknown",
            cleanPath(request.path),
            clean(userAgent.orEmpty(), USER_AGENT_LIMIT),
            cleanStack(request.stack),
        )
    }

    private fun clean(text: String, limit: Int): String =
        EMAIL.replace(CONTROL_CHARACTERS.replace(text, " "), "***@***").trim().take(limit)

    private fun cleanPath(path: String?): String {
        val route = path.orEmpty().substringBefore('?').substringBefore('#')
        return clean(PRIVATE_LINK.replace(UUID.replace(route, ":id"), "$1:token"), PATH_LIMIT).ifEmpty { "-" }
    }

    private fun cleanStack(stack: String?): String =
        stack.orEmpty().lines()
            .map { clean(it, STACK_LINE_LIMIT) }
            .filter { it.isNotEmpty() }
            .take(STACK_LINES)
            .joinToString(" | ")
            .ifEmpty { "-" }

    companion object {
        /**
         * Stable token at the start of every report line: the metric filter in BackendStack and the
         * digest grouping both rely on it.
         */
        const val CLIENT_ERROR_MARKER = "CLIENT_ERROR"

        private const val MESSAGE_LIMIT = 300
        private const val PATH_LIMIT = 120
        private const val USER_AGENT_LIMIT = 120
        private const val STACK_LINES = 6
        private const val STACK_LINE_LIMIT = 160

        private val CONTROL_CHARACTERS = Regex("\\p{Cntrl}+")
        private val EMAIL = Regex("[\\w.+-]+@[\\w-]+(\\.[\\w-]+)+")

        /** The payment page and a Loja order's page: whoever has the address can open them. */
        private val PRIVATE_LINK = Regex("^(/pagar/|/loja/encomenda/)[^/]+")
        private val UUID = Regex("[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}")
    }
}
