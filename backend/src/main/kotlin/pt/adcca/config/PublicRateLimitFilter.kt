package pt.adcca.config

import com.fasterxml.jackson.databind.ObjectMapper
import jakarta.servlet.FilterChain
import jakarta.servlet.http.HttpServletRequest
import jakarta.servlet.http.HttpServletResponse
import java.time.Clock
import java.time.Duration
import java.time.Instant
import java.util.concurrent.ConcurrentHashMap
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.context.properties.EnableConfigurationProperties
import org.springframework.http.HttpStatus
import org.springframework.http.MediaType
import org.springframework.http.ProblemDetail
import org.springframework.stereotype.Component
import org.springframework.web.filter.OncePerRequestFilter
import pt.adcca.error.Messages

/**
 * Fixed-window, per-client limits on the public endpoints that send email, create or change
 * records (OTP codes, contact form, sign-ups, parent self-service, upload URLs) or answer lookups
 * (the athlete duplicate check, which would otherwise let anyone probe NIF/CC numbers).
 * In-process is enough for the single backend instance; counters reset on restart.
 *
 * The client is identified by Cloudflare's CF-Connecting-IP when present (the API sits behind
 * Cloudflare and Caddy, so the socket address is a proxy), else the remote address.
 */
@Component
@EnableConfigurationProperties(RateLimitProperties::class)
class PublicRateLimitFilter(
    private val properties: RateLimitProperties,
    private val objectMapper: ObjectMapper,
    private val clock: Clock,
) : OncePerRequestFilter() {

    @Autowired
    constructor(properties: RateLimitProperties, objectMapper: ObjectMapper) :
        this(properties, objectMapper, Clock.systemUTC())

    private data class Rule(val maxRequests: Int, val window: Duration)
    private data class Window(val start: Instant, var count: Int)

    private val windows = ConcurrentHashMap<String, Window>()

    override fun shouldNotFilter(request: HttpServletRequest): Boolean =
        !properties.enabled || request.method != "POST" || ruleFor(request.requestURI) == null

    override fun doFilterInternal(request: HttpServletRequest, response: HttpServletResponse, chain: FilterChain) {
        val path = request.requestURI
        val (route, rule) = ruleFor(path) ?: return chain.doFilter(request, response)
        val key = "${clientOf(request)}|$route"
        val now = clock.instant()
        evictExpired(now)
        val window = windows.compute(key) { _, current ->
            if (current == null || current.start.plus(rule.window) <= now) {
                Window(now, 1)
            } else {
                current.apply { count++ }
            }
        }!!
        if (window.count > rule.maxRequests) {
            SecurityEventLog.warn(SecurityEvent.RATE_LIMITED, "POST {} from {}", route, clientOf(request))
            reject(response)
            return
        }
        chain.doFilter(request, response)
    }

    /** The rule for [path] with the route it counts under; a token in the address counts as one route. */
    private fun ruleFor(path: String): Pair<String, Rule>? {
        val route = PAYMENT_TOKEN.replace(path, "/api/v1/pay/*")
        return RULES[route]?.let { route to it }
    }

    private fun clientOf(request: HttpServletRequest): String = SecurityEventLog.clientIp(request)

    private fun evictExpired(now: Instant) {
        if (windows.size < EVICTION_THRESHOLD) return
        windows.entries.removeIf { it.value.start.plus(LONGEST_WINDOW) <= now }
    }

    private fun reject(response: HttpServletResponse) {
        val problem = ProblemDetail.forStatusAndDetail(HttpStatus.TOO_MANY_REQUESTS, Messages.RATE_LIMITED)
        response.status = HttpStatus.TOO_MANY_REQUESTS.value()
        response.contentType = MediaType.APPLICATION_PROBLEM_JSON_VALUE
        objectMapper.writeValue(response.outputStream, problem)
    }

    private companion object {
        const val EVICTION_THRESHOLD = 10_000
        val PAYMENT_TOKEN = Regex("^/api/v1/pay/[^/]+")
        val LONGEST_WINDOW: Duration = Duration.ofHours(1)
        val RULES = mapOf(
            // Generous per address: parents enrolling on one Wi-Fi or behind a carrier's NAT share it.
            // Each email still waits 60 s between codes and locks after 10 wrong ones.
            "/api/v1/enrollments/verify/request" to Rule(30, Duration.ofMinutes(10)),
            "/api/v1/enrollments/verify/confirm" to Rule(20, Duration.ofMinutes(10)),
            "/api/v1/enrollments/athletes/match" to Rule(20, Duration.ofMinutes(10)),
            "/api/v1/contact" to Rule(5, LONGEST_WINDOW),
            "/api/v1/enrollments" to Rule(30, LONGEST_WINDOW),
            // Parent self-service: already gated by email verification; these only cap abuse of a token.
            "/api/v1/enrollments/renew" to Rule(30, LONGEST_WINDOW),
            "/api/v1/enrollments/add-activity" to Rule(30, LONGEST_WINDOW),
            "/api/v1/enrollments/parent-cancel" to Rule(30, LONGEST_WINDOW),
            "/api/v1/equipment/orders" to Rule(30, LONGEST_WINDOW),
            "/api/v1/colonias/enrollments" to Rule(30, LONGEST_WINDOW),
            "/api/v1/ferias-desportivas/enrollments" to Rule(30, LONGEST_WINDOW),
            "/api/v1/shop/orders" to Rule(20, LONGEST_WINDOW),
            // Asking a phone to pay also has its own limit per number (MbwayPhoneLimit).
            "/api/v1/pay/*/mbway" to Rule(30, Duration.ofMinutes(10)),
            "/api/v1/pay/*/multibanco" to Rule(30, Duration.ofMinutes(10)),
            "/api/v1/documents/public-upload-url" to Rule(60, LONGEST_WINDOW),
            // The SPA sends at most a handful per page load, so this is generous even for a school's shared IP.
            "/api/v1/client-errors" to Rule(60, LONGEST_WINDOW),
            // One page breaking the policy sends a report per blocked item; this still caps a flood.
            "/api/v1/csp-reports" to Rule(60, LONGEST_WINDOW),
        )
    }
}
