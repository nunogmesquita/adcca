package pt.adcca.service

import ch.qos.logback.classic.Level
import ch.qos.logback.classic.Logger
import ch.qos.logback.classic.spi.ILoggingEvent
import ch.qos.logback.core.read.ListAppender
import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import pt.adcca.controller.dto.ClientErrorRequest

class ClientErrorServiceTest {

    private val service = ClientErrorService()
    private val logger = org.slf4j.LoggerFactory.getLogger(ClientErrorService::class.java) as Logger
    private val appender = ListAppender<ILoggingEvent>()

    @BeforeEach
    fun attach() {
        appender.start()
        logger.addAppender(appender)
    }

    @AfterEach
    fun detach() {
        logger.detachAppender(appender)
    }

    private fun reportedLine(request: ClientErrorRequest, userAgent: String? = "Mozilla/5.0 Chrome/120"): String {
        service.report(request, userAgent)
        assertEquals(1, appender.list.size)
        return appender.list.single().formattedMessage
    }

    @Test
    fun `logs one WARN line that starts with the marker and the message`() {
        service.report(ClientErrorRequest(message = "TypeError: x is undefined", source = "boundary"), "Chrome")

        val event = appender.list.single()
        assertEquals(Level.WARN, event.level)
        assertTrue(event.formattedMessage.startsWith("CLIENT_ERROR TypeError: x is undefined (source=boundary"))
    }

    @Test
    fun `never logs at ERROR, which would trigger the maintainer alarm`() {
        service.report(ClientErrorRequest(message = "boom"), null)

        assertTrue(appender.list.none { it.level.isGreaterOrEqual(Level.ERROR) })
    }

    @Test
    fun `drops the query string, hash and ids from the route`() {
        val line = reportedLine(
            ClientErrorRequest(
                message = "boom",
                path = "/admin/atletas/3f2504e0-4f89-41d3-9a0c-0305e82c3301/editar?token=secret#section",
            ),
        )

        assertTrue(line.contains("path=/admin/atletas/:id/editar,"), line)
        assertFalse(line.contains("secret"))
        assertFalse(line.contains("3f2504e0"))
    }

    @Test
    fun `masks e-mail addresses in the message and the stack`() {
        val line = reportedLine(
            ClientErrorRequest(
                message = "Falha para maria.silva+filhos@example.com",
                stack = "at send (joao@clube.pt)",
            ),
        )

        assertFalse(line.contains("maria.silva"))
        assertFalse(line.contains("joao@clube.pt"))
        assertTrue(line.contains("Falha para ***@***"), line)
    }

    @Test
    fun `keeps a forged log line on one line`() {
        val line = reportedLine(ClientErrorRequest(message = "boom\n2026-10-16 ERROR fake entry\r\tand more"))

        assertFalse(line.contains('\n'))
        assertFalse(line.contains('\r'))
        assertFalse(line.contains('\t'))
    }

    @Test
    fun `keeps only the first stack frames and truncates long lines`() {
        val stack = (1..20).joinToString("\n") { "at frame$it " + "x".repeat(400) }

        val line = reportedLine(ClientErrorRequest(message = "boom", stack = stack))

        assertTrue(line.contains("at frame6"), line)
        assertFalse(line.contains("at frame7"))
        assertTrue(line.length < 1_500, "line was ${line.length} characters")
    }

    @Test
    fun `falls back to placeholders for missing optional fields`() {
        val line = reportedLine(ClientErrorRequest(message = "boom"), userAgent = null)

        assertEquals("CLIENT_ERROR boom (source=unknown, path=-, ua=) stack: -", line)
    }
}
