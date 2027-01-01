package pt.adcca.config

import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.slf4j.LoggerFactory
import org.slf4j.MDC
import org.springframework.boot.Banner
import org.springframework.boot.WebApplicationType
import org.springframework.boot.builder.SpringApplicationBuilder
import org.springframework.boot.logging.LoggingSystem
import org.springframework.boot.test.system.CapturedOutput
import org.springframework.boot.test.system.OutputCaptureExtension
import tools.jackson.databind.JsonNode
import tools.jackson.databind.json.JsonMapper

/**
 * The log lines of the live server, written by its real configuration. Their shape is a contract:
 * Docker starts a new entry at `{"ts"` (adcca-refresh.sh), and the alarms and the log notifier read
 * the fields by name (backend-stack.ts, lambda/log-notifier).
 */
@ExtendWith(OutputCaptureExtension::class)
class ProdLogLinesTest {

    private val log = LoggerFactory.getLogger(ProdLogLinesTest::class.java)

    private class NoApp

    @AfterEach
    fun `back to the log format of the tests`() = writingLogsAs("test") {}

    @Test
    fun `a line starts with its time and has the fields the alarms and the notifier read`(output: CapturedOutput) {
        val line = prodLine(output) {
            MDC.putCloseable("flowId", "abc123").use { log.warn("Olá, \"{}\"\nadeus", "João") }
        }

        assertEquals(
            setOf("ts", "message", "logger_name", "thread_name", "level", "level_value", "flowId"),
            line.propertyNames().asSequence().toSet(),
        )
        assertEquals("Olá, \"João\"\nadeus", line["message"].asString())
        assertEquals(ProdLogLinesTest::class.java.name, line["logger_name"].asString())
        assertEquals("WARN", line["level"].asString())
        assertEquals("abc123", line["flowId"].asString())
    }

    @Test
    fun `a security event has a field of its own, which its alarm counts`(output: CapturedOutput) {
        val line = prodLine(output) {
            SecurityEventLog.warn(SecurityEvent.RATE_LIMITED, "POST {} from {}", "/api/v1/contact", "203.0.113.9")
        }

        assertEquals("RATE_LIMITED", line["security_event"].asString())
        assertEquals("WARN", line["level"].asString())
        assertEquals("security_event=RATE_LIMITED POST /api/v1/contact from 203.0.113.9", line["message"].asString())
    }

    @Test
    fun `an error is one line whose stack trace starts at the root cause`(output: CapturedOutput) {
        fun fail(depth: Int): Nothing = if (depth == 0) error("the cause") else fail(depth - 1)

        val line = prodLine(output) {
            val cause = runCatching { fail(100) }.exceptionOrNull()
            log.error("EMAIL_SEND_FAILED Failed to send", RuntimeException("the wrapper", cause))
        }

        val trace = line["stack_trace"].asString().lines()
        assertEquals("java.lang.IllegalStateException: the cause", trace.first())
        val wrapper = trace.indexOf("Wrapped by: java.lang.RuntimeException: the wrapper")
        assertTrue(wrapper > 0, trace.joinToString("\n"))
        assertEquals(30, trace.take(wrapper).count { it.startsWith("\tat ") })
    }

    /** The one line [write] logs on the live server. */
    private fun prodLine(output: CapturedOutput, write: () -> Unit): JsonNode {
        var before = 0
        writingLogsAs("prod") {
            before = output.out.length
            write()
        }
        val line = output.out.substring(before).trimEnd().lines().single()
        assertTrue(line.startsWith("{\"ts\":\""), line)
        return JsonMapper.shared().readTree(line)
    }

    /** Sets the logs up as the server does for [profile], without the rest of the app. */
    private fun writingLogsAs(profile: String, write: () -> Unit) {
        // Another test may have left them set up, and Spring Boot does that once.
        LoggingSystem.get(javaClass.classLoader).cleanUp()
        SpringApplicationBuilder(NoApp::class.java)
            .profiles(profile)
            .web(WebApplicationType.NONE)
            .bannerMode(Banner.Mode.OFF)
            .run()
            .use { write() }
    }
}
