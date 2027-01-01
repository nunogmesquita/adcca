package pt.adcca.config

import java.net.URI
import java.time.Clock
import java.time.Duration
import java.time.Instant
import java.time.ZoneOffset
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.skyscreamer.jsonassert.JSONAssert
import org.skyscreamer.jsonassert.JSONCompareMode
import org.springframework.http.ProblemDetail
import org.springframework.http.converter.json.ProblemDetailJacksonMixin
import org.springframework.mock.web.MockFilterChain
import org.springframework.mock.web.MockHttpServletRequest
import org.springframework.mock.web.MockHttpServletResponse
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post
import org.springframework.test.web.servlet.setup.MockMvcBuilders
import org.springframework.test.web.servlet.setup.StandaloneMockMvcBuilder
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RestController
import tools.jackson.databind.json.JsonMapper

class PublicRateLimitFilterTest {

    private var now = Instant.parse("2026-10-13T10:00:00Z")
    private val clock = object : Clock() {
        override fun getZone() = ZoneOffset.UTC
        override fun withZone(zone: java.time.ZoneId?) = this
        override fun instant() = now
    }

    /** Writes a problem the way the app's own mapper does. */
    private val jsonMapper = JsonMapper.builder()
        .addMixIn(ProblemDetail::class.java, ProblemDetailJacksonMixin::class.java)
        .build()
    private val filter = PublicRateLimitFilter(RateLimitProperties(enabled = true), jsonMapper, clock)

    private fun call(path: String, ip: String = "1.2.3.4", cfIp: String? = null): Int = answer(path, ip, cfIp).status

    private fun answer(path: String, ip: String = "1.2.3.4", cfIp: String? = null): MockHttpServletResponse {
        val request = MockHttpServletRequest("POST", path).apply {
            remoteAddr = ip
            if (cfIp != null) addHeader("CF-Connecting-IP", cfIp)
        }
        val response = MockHttpServletResponse()
        filter.doFilter(request, response, MockFilterChain())
        return response
    }

    @Test
    fun `code requests are limited per client`() {
        repeat(30) { assertEquals(200, call("/api/v1/enrollments/verify/request")) }
        assertEquals(429, call("/api/v1/enrollments/verify/request"))
        // Another client has its own budget.
        assertEquals(200, call("/api/v1/enrollments/verify/request", ip = "5.6.7.8"))
    }

    @Test
    fun `a refused client is told why in JSON`() {
        repeat(5) { call("/api/v1/contact") }

        val refused = answer("/api/v1/contact")

        assertEquals("application/problem+json", refused.contentType)
        JSONAssert.assertEquals(
            """{"title":"Too Many Requests","status":429,
            "detail":"Demasiados pedidos. Tente novamente dentro de alguns minutos."}""",
            refused.getContentAsString(Charsets.UTF_8),
            JSONCompareMode.STRICT,
        )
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
    fun `every address of one IPv6 network shares a budget`() {
        repeat(5) { assertEquals(200, call("/api/v1/contact", cfIp = "2001:db8:1:2::$it")) }

        listOf("2001:db8:1:2:aaaa:bbbb:cccc:dddd", "2001:0DB8:0001:0002::1").forEach {
            assertEquals(429, call("/api/v1/contact", cfIp = it), it)
        }
        // The next network is someone else's.
        assertEquals(200, call("/api/v1/contact", cfIp = "2001:db8:1:3::1"))
    }

    @Test
    fun `an address that is IPv4 written as IPv6, or no address at all, is counted on its own`() {
        listOf("::ffff:1.2.3.4", "::ffff:5.6.7.8", "not:an:address").forEach { client ->
            repeat(5) { assertEquals(200, call("/api/v1/contact", cfIp = client), client) }
            assertEquals(429, call("/api/v1/contact", cfIp = client), client)
        }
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
    fun `a request counts the same however its address is written`() {
        // Spring decodes the address before choosing the endpoint, so every spelling reaches the same one.
        val spellings = listOf("/api/v1/contact", "/api/v1/%63ontact", "/api/v1/c%6Fntact", "/api/%76%31/contact")
        val mvc = MockMvcBuilders.standaloneSetup(ContactStub()).addFilters<StandaloneMockMvcBuilder>(filter).build()
        val send = { path: String -> mvc.perform(post(URI.create(path))).andReturn().response.status }

        repeat(5) { assertEquals(200, send(spellings[it % spellings.size])) }

        spellings.forEach { assertEquals(429, send(it), it) }
    }

    @Test
    fun `other routes are not limited`() {
        repeat(50) { assertEquals(200, call("/api/v1/admin/athletes")) }
    }

    @RestController
    private class ContactStub {
        @PostMapping("/api/v1/contact")
        fun send() = "ok"
    }
}
