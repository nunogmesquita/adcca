package pt.adcca.service

import ch.qos.logback.classic.Logger
import ch.qos.logback.classic.spi.ILoggingEvent
import ch.qos.logback.core.read.ListAppender
import java.time.Instant
import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.mockito.kotlin.any
import org.mockito.kotlin.doReturn
import org.mockito.kotlin.doThrow
import org.mockito.kotlin.mock
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import pt.adcca.repository.OtpChallengeRepository

class OtpCleanupSchedulerTest {

    private val repository = mock<OtpChallengeRepository>()
    private val lockout = mock<OtpLockout>()
    private val scheduler = OtpCleanupScheduler(repository, lockout)
    private val logger = org.slf4j.LoggerFactory.getLogger(OtpCleanupScheduler::class.java) as Logger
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

    private fun heartbeats() = appender.list.count { it.formattedMessage == OtpCleanupScheduler.HEARTBEAT_MARKER }

    @Test
    fun `logs a heartbeat after every run, even when nothing expired`() {
        whenever(repository.deleteExpired(any())).doReturn(0)

        scheduler.purgeExpired()

        assertEquals(1, heartbeats())
        verify(lockout).purgeStale()
    }

    @Test
    fun `logs a heartbeat after purging expired challenges`() {
        whenever(repository.deleteExpired(any<Instant>())).doReturn(3)

        scheduler.purgeExpired()

        assertEquals(1, heartbeats())
    }

    @Test
    fun `no heartbeat when the database call fails`() {
        whenever(repository.deleteExpired(any<Instant>())).doThrow(IllegalStateException("db down"))

        assertThrows(IllegalStateException::class.java) { scheduler.purgeExpired() }

        assertEquals(0, heartbeats())
    }
}
