package pt.adcca.config

import com.fasterxml.jackson.databind.ObjectMapper
import jakarta.servlet.FilterChain
import jakarta.servlet.http.HttpServletRequest
import jakarta.servlet.http.HttpServletResponse
import java.net.Inet6Address
import java.net.InetAddress
import java.time.Clock
import java.time.Duration
import java.time.Instant
import java.util.concurrent.ConcurrentHashMap
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.context.properties.EnableConfigurationProperties
import org.springframework.http.HttpStatus
import org.springframework.http.MediaType
import org.springframework.http.ProblemDetail
import org.springframework.http.server.RequestPath
import org.springframework.stereotype.Component
import org.springframework.web.filter.OncePerRequestFilter
import org.springframework.web.util.pattern.PathPattern
import org.springframework.web.util.pattern.PathPatternParser
import pt.adcca.error.Messages

/**
 * Fixed-window, per-client limits on the public endpoints that send email, create or change
 * records (OTP codes, contact form, sign-ups, parent self-service, upload URLs) or answer lookups
 * (the athlete duplicate check, which would otherwise let anyone probe NIF/CC numbers).
 * In-process is enough for the single backend instance; counters reset on restart.
 *
 * The client is identified by Cloudflare's CF-Connecting-IP when present (the API sits behind
 * Cloudflare and Caddy, so the socket address is a proxy), else the remote address. On IPv6 it is the
 * network that counts, not the single address (see [clientOf]).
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

    private data class Rule(val route: PathPattern, val maxRequests: Int, val window: Duration)
    private data class Window(val start: Instant, var count: Int)

    private val windows = ConcurrentHashMap<String, Window>()

    override fun shouldNotFilter(request: HttpServletRequest): Boolean =
        !properties.enabled || request.method != "POST" || ruleFor(request) == null

    override fun doFilterInternal(request: HttpServletRequest, response: HttpServletResponse, chain: FilterChain) {
        val rule = ruleFor(request) ?: return chain.doFilter(request, response)
        val route = rule.route.patternString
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
            SecurityEventLog.warn(
                SecurityEvent.RATE_LIMITED,
                "POST {} from {}",
                route,
                SecurityEventLog.clientIp(request),
            )
            reject(response)
            return
        }
        chain.doFilter(request, response)
    }

    /** The rule for the endpoint [request] reaches, matched the way Spring MVC matches its routes. */
    private fun ruleFor(request: HttpServletRequest): Rule? {
        val path = RequestPath.parse(request.requestURI, request.contextPath).pathWithinApplication()
        return RULES.firstOrNull { it.route.matches(path) }
    }

    /**
     * Whom a request is counted against: an IPv4 address, or the network half of an IPv6 one. A home, a phone or a
     * server on IPv6 is given that whole network, so each request could come from another of its addresses.
     */
    private fun clientOf(request: HttpServletRequest): String {
        val ip = SecurityEventLog.clientIp(request)
        if (':' !in ip) return ip
        // In brackets, Java only ever reads the text as an address and never looks a name up.
        val address = runCatching { InetAddress.getByName("[$ip]") }.getOrNull() as? Inet6Address ?: return ip
        return address.address.copyOf(IPV6_NETWORK_BYTES).toHexString()
    }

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
        const val IPV6_NETWORK_BYTES = 8
        val LONGEST_WINDOW: Duration = Duration.ofHours(1)
        val RULES = listOf(
            // Generous per address: parents enrolling on one Wi-Fi or behind a carrier's NAT share it.
            // Each email still waits 60 s between codes and locks after 10 wrong ones.
            rule("/api/v1/enrollments/verify/request", 30, Duration.ofMinutes(10)),
            rule("/api/v1/enrollments/verify/confirm", 20, Duration.ofMinutes(10)),
            rule("/api/v1/enrollments/athletes/match", 20, Duration.ofMinutes(10)),
            rule("/api/v1/contact", 5, LONGEST_WINDOW),
            rule("/api/v1/enrollments", 30, LONGEST_WINDOW),
            // Parent self-service: already gated by email verification; these only cap abuse of a token.
            rule("/api/v1/enrollments/renew", 30, LONGEST_WINDOW),
            rule("/api/v1/enrollments/add-activity", 30, LONGEST_WINDOW),
            rule("/api/v1/enrollments/parent-cancel", 30, LONGEST_WINDOW),
            rule("/api/v1/equipment/orders", 30, LONGEST_WINDOW),
            rule("/api/v1/colonias/enrollments", 30, LONGEST_WINDOW),
            rule("/api/v1/ferias-desportivas/enrollments", 30, LONGEST_WINDOW),
            rule("/api/v1/shop/orders", 20, LONGEST_WINDOW),
            // Asking a phone to pay also has its own limit per number (MbwayPhoneLimit).
            rule("/api/v1/pay/{token}/mbway", 30, Duration.ofMinutes(10)),
            rule("/api/v1/pay/{token}/multibanco", 30, Duration.ofMinutes(10)),
            rule("/api/v1/documents/public-upload-url", 60, LONGEST_WINDOW),
            // The SPA sends at most a handful per page load, so this is generous even for a school's shared IP.
            rule("/api/v1/client-errors", 60, LONGEST_WINDOW),
            // One page breaking the policy sends a report per blocked item; this still caps a flood.
            rule("/api/v1/csp-reports", 60, LONGEST_WINDOW),
        )

        fun rule(route: String, maxRequests: Int, window: Duration) =
            Rule(PathPatternParser.defaultInstance.parse(route), maxRequests, window)
    }
}
