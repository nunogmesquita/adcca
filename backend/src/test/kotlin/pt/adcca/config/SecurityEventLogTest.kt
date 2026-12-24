package pt.adcca.config

import ch.qos.logback.classic.Logger
import ch.qos.logback.classic.LoggerContext
import ch.qos.logback.classic.spi.ILoggingEvent
import ch.qos.logback.core.read.ListAppender
import com.fasterxml.jackson.databind.ObjectMapper
import net.logstash.logback.encoder.LogstashEncoder
import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.slf4j.LoggerFactory
import org.springframework.mock.web.MockHttpServletRequest

class SecurityEventLogTest {

    private val logger = LoggerFactory.getLogger("pt.adcca.security") as Logger
    private val appender = ListAppender<ILoggingEvent>().apply { start() }.also { logger.addAppender(it) }

    @AfterEach
    fun detach() {
        logger.detachAppender(appender)
    }

    @Test
    fun `the prod JSON line carries a top-level security_event field, the alarm's contract`() {
        SecurityEventLog.warn(SecurityEvent.RATE_LIMITED, "POST {} from {}", "/api/v1/contact", "203.0.113.9")

        val encoder = LogstashEncoder().apply {
            context = LoggerFactory.getILoggerFactory() as LoggerContext
            start()
        }
        val json = ObjectMapper().readTree(encoder.encode(appender.list.single()))

        assertEquals("RATE_LIMITED", json["security_event"].asText())
        assertEquals("WARN", json["level"].asText())
        assertTrue(json["message"].asText().endsWith("POST /api/v1/contact from 203.0.113.9"))
    }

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
