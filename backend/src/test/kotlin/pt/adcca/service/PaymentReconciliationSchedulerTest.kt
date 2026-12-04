package pt.adcca.service

import ch.qos.logback.classic.Logger
import ch.qos.logback.classic.spi.ILoggingEvent
import ch.qos.logback.core.read.ListAppender
import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.Test
import org.mockito.kotlin.mock
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import pt.adcca.config.IfthenpayProperties

class PaymentReconciliationSchedulerTest {

    private val reconciliation: PaymentReconciliationService = mock()

    @Test
    fun `does nothing while ifthenpay is disabled`() {
        PaymentReconciliationScheduler(IfthenpayProperties(enabled = false), reconciliation).run()

        verify(reconciliation, never()).reconcile()
    }

    @Test
    fun `runs the reconciliation when enabled and logs that it completed`() {
        val completed = completionLinesDuring {
            PaymentReconciliationScheduler(IfthenpayProperties(enabled = true), reconciliation).run()
        }

        verify(reconciliation).reconcile()
        assertThat(completed).isEqualTo(1)
    }

    @Test
    fun `a failing run does not escape the scheduler and logs no completion`() {
        whenever(reconciliation.reconcile()).thenThrow(IfthenpayException("down"))

        val completed = completionLinesDuring {
            PaymentReconciliationScheduler(IfthenpayProperties(enabled = true), reconciliation).run()
        }

        assertThat(completed).isZero()
    }

    private fun completionLinesDuring(block: () -> Unit): Int {
        val logger = org.slf4j.LoggerFactory.getLogger(PaymentReconciliationScheduler::class.java) as Logger
        val appender = ListAppender<ILoggingEvent>().also { it.start() }
        logger.addAppender(appender)
        try {
            block()
        } finally {
            logger.detachAppender(appender)
        }
        return appender.list.count { it.formattedMessage == PaymentReconciliationScheduler.RUN_COMPLETED_MARKER }
    }
}
