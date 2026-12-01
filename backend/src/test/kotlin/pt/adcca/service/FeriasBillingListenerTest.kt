package pt.adcca.service

import java.math.BigDecimal
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test
import org.mockito.kotlin.any
import org.mockito.kotlin.argumentCaptor
import org.mockito.kotlin.eq
import org.mockito.kotlin.mock
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever

class FeriasBillingListenerTest {

    private val billing = mock<FeriasBillingService>()
    private val notifier = mock<FeriasNotifier>()
    private val listener = FeriasBillingListener(billing, notifier)

    private val ok = UUID.randomUUID()
    private val broken = UUID.randomUUID()
    private val billed = FeriasBillingOutcome(null, BigDecimal.ZERO)

    @Test
    fun `one booking failing to bill keeps the others' outcomes and flags only itself`() {
        whenever(billing.bill(ok)).thenReturn(billed)
        whenever(billing.bill(broken)).thenThrow(IllegalStateException("ifthenpay down"))

        listener.onBookingChanged(FeriasBookingChangedEvent(listOf(ok, broken), FeriasChange.CONFIRMED))

        val outcomes = argumentCaptor<Map<UUID, FeriasBillingOutcome?>>()
        val failed = argumentCaptor<Set<UUID>>()
        verify(notifier).notify(eq(FeriasChange.CONFIRMED), outcomes.capture(), failed.capture())
        assertEquals(billed, outcomes.firstValue[ok])
        assertNull(outcomes.firstValue[broken])
        assertEquals(setOf(broken), failed.firstValue)
    }

    @Test
    fun `siblings billed together all wait for the payment when their joint invoice fails`() {
        whenever(billing.billTogether(any())).thenThrow(IllegalStateException("ifthenpay down"))

        listener.onBookingChanged(FeriasBookingChangedEvent(listOf(ok, broken), FeriasChange.CONFIRMED, joint = true))

        val failed = argumentCaptor<Set<UUID>>()
        verify(notifier).notify(eq(FeriasChange.CONFIRMED), any(), failed.capture())
        assertEquals(setOf(ok, broken), failed.firstValue)
    }
}
