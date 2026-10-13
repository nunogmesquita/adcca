package pt.adcca.config

import jakarta.servlet.FilterChain
import jakarta.servlet.http.HttpServletRequest
import jakarta.servlet.http.HttpServletResponse
import java.util.UUID
import org.slf4j.MDC
import org.springframework.stereotype.Component
import org.springframework.web.filter.OncePerRequestFilter

/**
 * Propagates or generates an X-Flow-ID header for request correlation.
 * The flow ID is added to MDC for structured logging and to the response headers.
 *
 * Spring Boot registers this filter with the servlet container and the security chain adds it
 * again; OncePerRequestFilter makes the second pass a no-op. A client-supplied id is only
 * trusted when it is a short token (it goes into every log line and back into the response),
 * otherwise a fresh one is generated.
 */
@Component
class FlowIdFilter : OncePerRequestFilter() {

    companion object {
        const val FLOW_ID_HEADER = "X-Flow-ID"
        const val MDC_KEY = "flowId"
        private val VALID_FLOW_ID = Regex("^[A-Za-z0-9-]{1,64}$")
    }

    override fun doFilterInternal(request: HttpServletRequest, response: HttpServletResponse, chain: FilterChain) {
        val flowId = request.getHeader(FLOW_ID_HEADER)?.takeIf { VALID_FLOW_ID.matches(it) }
            ?: UUID.randomUUID().toString()

        MDC.put(MDC_KEY, flowId)
        response.setHeader(FLOW_ID_HEADER, flowId)

        try {
            chain.doFilter(request, response)
        } finally {
            MDC.remove(MDC_KEY)
        }
    }
}
