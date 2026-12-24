package pt.adcca.config

import com.fasterxml.jackson.databind.ObjectMapper
import java.time.Clock
import java.time.Duration
import java.time.Instant
import java.time.ZoneOffset
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.springframework.mock.web.MockFilterChain
import org.springframework.mock.web.MockHttpServletRequest
import org.springframework.mock.web.MockHttpServletResponse

class PublicRateLimitFilterTest {

    private var now = Instant.parse("2026-10-13T10:00:00Z")
    private val clock = object : Clock() {
        override fun getZone() = ZoneOffset.UTC
        override fun withZone(zone: java.time.ZoneId?) = this
        override fun instant() = now
    }
    private val filter = PublicRateLimitFilter(RateLimitProperties(enabled = true), ObjectMapper(), clock)

    private fun call(path: String, ip: String = "1.2.3.4", cfIp: String? = null): Int {
        val request = MockHttpServletRequest("POST", path).apply {
            remoteAddr = ip
            if (cfIp != null) addHeader("CF-Connecting-IP", cfIp)
        }
        val response = MockHttpServletResponse()
        filter.doFilter(request, response, MockFilterChain())
        return response.status
    }

    @Test
    fun `code requests are limited per client`() {
        repeat(30) { assertEquals(200, call("/api/v1/enrollments/verify/request")) }
        assertEquals(429, call("/api/v1/enrollments/verify/request"))
        // Another client has its own budget.
        assertEquals(200, call("/api/v1/enrollments/verify/request", ip = "5.6.7.8"))
    }

    @Test
    fun `payment requests are counted together, whatever the link`() {
        repeat(30) { assertEquals(200, call("/api/v1/pay/token-$it/mbway")) }
        assertEquals(429, call("/api/v1/pay/another/mbway"))
        assertEquals(200, call("/api/v1/pay/another/multibanco"))
    }

    @Test
    fun `the budget resets after the window`() {
        repeat(5) { call("/api/v1/enrollments/verify/request") }
        now = now.plus(Duration.ofMinutes(11))

        assertEquals(200, call("/api/v1/enrollments/verify/request"))
    }

    @Test
    fun `the Cloudflare client address identifies the caller`() {
        repeat(5) { call("/api/v1/contact", ip = "10.0.0.1", cfIp = "9.9.9.9") }

        assertEquals(429, call("/api/v1/contact", ip = "10.0.0.2", cfIp = "9.9.9.9"))
    }

    @Test
    fun `crash reports are limited per client, with a generous budget`() {
        repeat(60) { assertEquals(200, call("/api/v1/client-errors")) }
        assertEquals(429, call("/api/v1/client-errors"))
        assertEquals(200, call("/api/v1/client-errors", ip = "5.6.7.8"))
    }

    @Test
    fun `the athlete duplicate check is limited, so NIF and CC numbers cannot be probed in bulk`() {
        repeat(20) { assertEquals(200, call("/api/v1/enrollments/athletes/match")) }
        assertEquals(429, call("/api/v1/enrollments/athletes/match"))
    }

    @Test
    fun `parent self-service changes are limited per client`() {
        listOf(
            "/api/v1/enrollments/renew",
            "/api/v1/enrollments/add-activity",
            "/api/v1/enrollments/parent-cancel",
            "/api/v1/equipment/orders",
        ).forEach { path ->
            repeat(30) { assertEquals(200, call(path)) }
            assertEquals(429, call(path), path)
        }
    }

    @Test
    fun `other routes are not limited`() {
        repeat(50) { assertEquals(200, call("/api/v1/admin/athletes")) }
    }
}
