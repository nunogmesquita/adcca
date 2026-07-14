package pt.adcca.config

import jakarta.servlet.Filter
import jakarta.servlet.FilterChain
import jakarta.servlet.ServletRequest
import jakarta.servlet.ServletResponse
import jakarta.servlet.http.HttpServletRequest
import jakarta.servlet.http.HttpServletResponse
import org.slf4j.MDC
import org.springframework.stereotype.Component
import java.util.UUID

/**
 * Propagates or generates an X-Flow-ID header for request correlation.
 * The flow ID is added to MDC for structured logging and to the response headers.
 */
@Component
class FlowIdFilter : Filter {

    companion object {
        const val FLOW_ID_HEADER = "X-Flow-ID"
    }

    override fun doFilter(request: ServletRequest, response: ServletResponse, chain: FilterChain) {
        val httpRequest = request as HttpServletRequest
        val httpResponse = response as HttpServletResponse

        val flowId = httpRequest.getHeader(FLOW_ID_HEADER) ?: UUID.randomUUID().toString()

        MDC.put(FLOW_ID_HEADER, flowId)
        httpResponse.setHeader(FLOW_ID_HEADER, flowId)

        try {
            chain.doFilter(request, response)
        } finally {
            MDC.remove(FLOW_ID_HEADER)
        }
    }
}
