package pt.adcca.config

import com.fasterxml.jackson.databind.ObjectMapper
import jakarta.servlet.http.HttpServletRequest
import jakarta.servlet.http.HttpServletResponse
import org.springframework.http.HttpStatus
import org.springframework.http.MediaType
import org.springframework.http.ProblemDetail
import org.springframework.security.access.AccessDeniedException
import org.springframework.security.core.AuthenticationException
import org.springframework.security.web.AuthenticationEntryPoint
import org.springframework.security.web.access.AccessDeniedHandler
import org.springframework.stereotype.Component
import pt.adcca.error.Messages

/**
 * Returns RFC 7807 (application/problem+json) responses for authentication
 * and authorization failures, instead of Spring's default HTML error pages.
 */
@Component
class AuthEntryPoint(
    private val objectMapper: ObjectMapper,
) : AuthenticationEntryPoint, AccessDeniedHandler {

    override fun commence(
        request: HttpServletRequest,
        response: HttpServletResponse,
        authException: AuthenticationException,
    ) {
        SecurityEventLog.warn(
            SecurityEvent.AUTH_FAILED,
            "{} {} from {}: {}",
            request.method,
            request.requestURI,
            SecurityEventLog.clientIp(request),
            authException.javaClass.simpleName,
        )
        writeResponse(
            response = response,
            status = HttpStatus.UNAUTHORIZED,
            detail = Messages.AUTH_UNAUTHENTICATED,
        )
    }

    override fun handle(
        request: HttpServletRequest,
        response: HttpServletResponse,
        accessDeniedException: AccessDeniedException,
    ) {
        SecurityEventLog.warn(
            SecurityEvent.ACCESS_DENIED,
            "{} {} from {} (user {})",
            request.method,
            request.requestURI,
            SecurityEventLog.clientIp(request),
            request.userPrincipal?.name ?: "-",
        )
        writeResponse(
            response = response,
            status = HttpStatus.FORBIDDEN,
            detail = Messages.AUTH_FORBIDDEN,
        )
    }

    private fun writeResponse(response: HttpServletResponse, status: HttpStatus, detail: String) {
        val problem = ProblemDetail.forStatusAndDetail(status, detail)
        response.status = status.value()
        response.contentType = MediaType.APPLICATION_PROBLEM_JSON_VALUE
        objectMapper.writeValue(response.outputStream, problem)
    }
}
