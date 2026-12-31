package pt.adcca.config

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.springframework.mock.web.MockHttpServletRequest

class SecurityEventLogTest {

    @Test
    fun `the client IP is Cloudflare's header when present`() {
        val request = MockHttpServletRequest().apply { remoteAddr = "172.68.0.1" }
        assertEquals("172.68.0.1", SecurityEventLog.clientIp(request))

        request.addHeader("CF-Connecting-IP", " 203.0.113.9 ")
        assertEquals("203.0.113.9", SecurityEventLog.clientIp(request))
    }

    @Test
    fun `private links are logged without their token`() {
        mapOf(
            "/api/v1/pay/s3cret/mbway" to "/api/v1/pay/***/mbway",
            "/api/v1/shop/orders/s3cret" to "/api/v1/shop/orders/***",
            "/api/v1/shop/articles/1" to "/api/v1/shop/articles/1",
        ).forEach { (path, logged) ->
            assertEquals(logged, SecurityEventLog.pathOf(MockHttpServletRequest("GET", path)))
        }
    }
}
