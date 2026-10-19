package pt.adcca.service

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
    fun `runs the reconciliation when enabled`() {
        PaymentReconciliationScheduler(IfthenpayProperties(enabled = true), reconciliation).run()

        verify(reconciliation).reconcile()
    }

    @Test
    fun `a failing run does not escape the scheduler`() {
        whenever(reconciliation.reconcile()).thenThrow(IfthenpayException("down"))

        PaymentReconciliationScheduler(IfthenpayProperties(enabled = true), reconciliation).run()
    }
}
