package pt.adcca.service

import java.math.BigDecimal
import java.time.Clock
import java.time.Instant
import java.time.ZoneId
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.mockito.kotlin.any
import org.mockito.kotlin.mock
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import pt.adcca.model.Invoice
import pt.adcca.model.InvoiceStatus
import pt.adcca.model.Parent
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.PaymentNoteNumberCounterRepository

class PaymentNoteNumberServiceTest {

    private val counterRepository: PaymentNoteNumberCounterRepository = mock()

    private fun service(instant: String) = PaymentNoteNumberService(
        counterRepository,
        Clock.fixed(Instant.parse(instant), ZoneId.of("Europe/Lisbon")),
    )

    private fun invoice() = Invoice(
        parent = Parent(name = "Maria", email = "m@t.com", relation = ParentRelation.MAE),
        referenceMonth = "2026-11",
        grossAmount = BigDecimal("50.00"),
        netAmount = BigDecimal("50.00"),
        status = InvoiceStatus.SENT,
    )

    @Test
    fun `format has no zero padding`() {
        assertEquals("2026/1", PaymentNoteNumberService.format(2026, 1))
        assertEquals("2026/123", PaymentNoteNumberService.format(2026, 123))
    }

    @Test
    fun `assign stores the allocated number on the invoice`() {
        whenever(counterRepository.allocateNext(2026)).thenReturn(7)
        val inv = invoice()

        val number = service("2026-11-08T09:00:00Z").assign(inv)

        assertEquals("2026/7", number)
        assertEquals("2026/7", inv.paymentNoteNumber)
        assertEquals(2026, inv.paymentNoteYear)
        assertEquals(7, inv.paymentNoteSequence)
    }

    @Test
    fun `assign keeps the number when the invoice already has one`() {
        val inv = invoice().apply { paymentNoteNumber = "2026/3" }

        assertEquals("2026/3", service("2026-12-20T09:00:00Z").assign(inv))
        verify(counterRepository, never()).allocateNext(any())
    }

    @Test
    fun `assign restarts the series in a new year`() {
        whenever(counterRepository.allocateNext(2027)).thenReturn(1)

        assertEquals("2027/1", service("2027-01-02T09:00:00Z").assign(invoice()))
    }
}
