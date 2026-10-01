package pt.adcca.service

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.mockito.junit.jupiter.MockitoExtension
import org.mockito.kotlin.mock
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import pt.adcca.model.AssociationSettings
import pt.adcca.model.Invoice
import pt.adcca.model.InvoiceStatus
import pt.adcca.model.Parent
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.ReceiptNumberCounterRepository
import java.math.BigDecimal
import java.time.Clock
import java.time.Instant
import java.time.ZoneId

@ExtendWith(MockitoExtension::class)
class ReceiptNumberServiceTest {

    private val counterRepository: ReceiptNumberCounterRepository = mock()
    private val settingsService: SettingsService = mock()

    private val lisbon = ZoneId.of("Europe/Lisbon")

    // 2025-07-01 12:00 UTC — comfortably inside calendar year 2025 in the Lisbon zone.
    private fun clockAt(instant: String): Clock = Clock.fixed(Instant.parse(instant), lisbon)

    private fun service(clock: Clock) =
        ReceiptNumberService(counterRepository, settingsService, clock)

    private fun invoice(): Invoice {
        val parent = Parent(name = "Maria", email = "m@t.com", relation = ParentRelation.MAE)
        return Invoice(
            parent = parent,
            referenceMonth = "2025-07",
            grossAmount = BigDecimal("50.00"),
            netAmount = BigDecimal("50.00"),
            status = InvoiceStatus.PAID,
        )
    }

    @Test
    fun `format pads the sequence to four digits`() {
        assertEquals("2025/0001", ReceiptNumberService.format(2025, 1))
        assertEquals("2025/3081", ReceiptNumberService.format(2025, 3081))
        assertEquals("2025/12345", ReceiptNumberService.format(2025, 12345))
    }

    @Test
    fun `assign uses the configured start for the first receipt of the year`() {
        whenever(settingsService.getSettings()).thenReturn(AssociationSettings(receiptNumberStart = 3081))
        whenever(counterRepository.allocateNext(2025, 3081)).thenReturn(3081)
        val inv = invoice()

        val number = service(clockAt("2025-07-01T12:00:00Z")).assign(inv)

        assertEquals("2025/3081", number)
        assertEquals("2025/3081", inv.receiptNumber)
        assertEquals(2025, inv.receiptYear)
        assertEquals(3081, inv.receiptSequence)
    }

    @Test
    fun `assign uses the allocated sequence on subsequent receipts`() {
        whenever(settingsService.getSettings()).thenReturn(AssociationSettings(receiptNumberStart = 1))
        whenever(counterRepository.allocateNext(2025, 1)).thenReturn(42)
        val inv = invoice()

        val number = service(clockAt("2025-11-30T23:00:00Z")).assign(inv)

        assertEquals("2025/0042", number)
        assertEquals(42, inv.receiptSequence)
    }

    @Test
    fun `assign is idempotent when the invoice already has a receipt number`() {
        val inv = invoice().apply {
            receiptNumber = "2025/0007"
            receiptYear = 2025
            receiptSequence = 7
        }

        val number = service(clockAt("2025-07-01T12:00:00Z")).assign(inv)

        assertEquals("2025/0007", number)
        verify(counterRepository, org.mockito.kotlin.never()).allocateNext(org.mockito.kotlin.any(), org.mockito.kotlin.any())
    }

    @Test
    fun `assign keys allocation on the calendar year (new year resets)`() {
        whenever(settingsService.getSettings()).thenReturn(AssociationSettings(receiptNumberStart = 1))
        whenever(counterRepository.allocateNext(2026, 1)).thenReturn(1)
        val inv = invoice()

        val number = service(clockAt("2026-01-01T09:00:00Z")).assign(inv)

        assertEquals("2026/0001", number)
        verify(counterRepository).allocateNext(2026, 1)
    }
}
