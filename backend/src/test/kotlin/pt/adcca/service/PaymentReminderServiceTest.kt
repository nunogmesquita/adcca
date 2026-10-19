package pt.adcca.service

import java.math.BigDecimal
import java.time.Instant
import java.time.LocalDate
import java.util.Optional
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.mockito.InjectMocks
import org.mockito.Mock
import org.mockito.junit.jupiter.MockitoExtension
import org.mockito.kotlin.any
import org.mockito.kotlin.eq
import org.mockito.kotlin.never
import org.mockito.kotlin.times
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import pt.adcca.model.AssociationSettings
import pt.adcca.model.Invoice
import pt.adcca.model.InvoiceStatus
import pt.adcca.model.Parent
import pt.adcca.model.enums.ParentRelation

@ExtendWith(MockitoExtension::class)
class PaymentReminderServiceTest {

    @InjectMocks
    private lateinit var service: PaymentReminderService

    @Mock
    private lateinit var invoiceRepository: pt.adcca.repository.InvoiceRepository

    @Mock
    private lateinit var emailService: EmailService

    @Mock
    private lateinit var paymentInstrumentService: PaymentInstrumentService

    @Mock
    private lateinit var settingsService: SettingsService

    private fun invoice(status: InvoiceStatus): Invoice {
        val parent = Parent(
            name = "Ana",
            email = "ana@example.com",
            phone = "912345678",
            relation = ParentRelation.MAE,
        )
        return Invoice(
            parent = parent,
            referenceMonth = "2026-01",
            grossAmount = BigDecimal("30.00"),
            netAmount = BigDecimal("30.00"),
            status = status,
        )
    }

    @Test
    fun `sendRemindersForAllUnpaid sends one reminder per unpaid invoice`() {
        val invoices = listOf(invoice(InvoiceStatus.SENT), invoice(InvoiceStatus.OVERDUE))
        whenever(invoiceRepository.findByStatusIn(any())).thenReturn(invoices)
        whenever(emailService.sendPaymentReminder(any(), any())).thenReturn(true)

        val result = service.sendRemindersForAllUnpaid()

        assertEquals(2, result.sent)
        assertEquals(0, result.skipped)
        // Each reminder carries live payment instruments (reused unless expired or the amount changed).
        invoices.forEach { verify(paymentInstrumentService).ensureLivePair(it) }
        assertEquals(0, result.failed)
        verify(emailService, times(2)).sendPaymentReminder(any(), any())
        invoices.forEach { assertNotNull(it.lastReminderAt) }
    }

    @Test
    fun `sendRemindersForAllUnpaid counts a disabled or templateless send as skipped`() {
        whenever(invoiceRepository.findByStatusIn(any())).thenReturn(listOf(invoice(InvoiceStatus.SENT)))
        whenever(emailService.sendPaymentReminder(any(), any())).thenReturn(false)

        val result = service.sendRemindersForAllUnpaid()

        assertEquals(0, result.sent)
        assertEquals(1, result.skipped)
    }

    @Test
    fun `a reminder that was not sent leaves lastReminderAt untouched`() {
        val inv = invoice(InvoiceStatus.SENT)
        whenever(invoiceRepository.findByStatusIn(any())).thenReturn(listOf(inv))
        whenever(emailService.sendPaymentReminder(any(), any())).thenReturn(false)

        service.sendRemindersForAllUnpaid()

        assertNull(inv.lastReminderAt)
    }

    @Test
    fun `sendRemindersForAllUnpaid counts a thrown send as failed`() {
        whenever(invoiceRepository.findByStatusIn(any())).thenReturn(listOf(invoice(InvoiceStatus.OVERDUE)))
        whenever(emailService.sendPaymentReminder(any(), any())).thenThrow(RuntimeException("SES down"))

        val result = service.sendRemindersForAllUnpaid()

        assertEquals(0, result.sent)
        assertEquals(1, result.failed)
    }

    @Test
    fun `sendReminderForInvoice skips an invoice that is not reminder-eligible`() {
        val id = UUID.randomUUID()
        whenever(invoiceRepository.findById(eq(id))).thenReturn(Optional.of(invoice(InvoiceStatus.PAID)))

        val result = service.sendReminderForInvoice(id)

        assertEquals(0, result.sent)
        assertEquals(1, result.skipped)
        verify(emailService, never()).sendPaymentReminder(any(), any())
    }

    @Test
    fun `sendReminderForInvoice throws when the invoice does not exist`() {
        val id = UUID.randomUUID()
        whenever(invoiceRepository.findById(eq(id))).thenReturn(Optional.empty())

        org.junit.jupiter.api.Assertions.assertThrows(pt.adcca.error.NotFoundException::class.java) {
            service.sendReminderForInvoice(id)
        }
    }

    // --- Daily sweep ---

    private val today = LocalDate.of(2026, 11, 20)

    private fun dueInvoice(status: InvoiceStatus, dueDate: String, lastReminder: String? = null) =
        invoice(status).apply {
            this.dueDate = LocalDate.parse(dueDate)
            lastReminderAt = lastReminder?.let { Instant.parse(it) }
        }

    private fun sweepWith(sent: List<Invoice> = emptyList(), overdue: List<Invoice> = emptyList()) {
        whenever(settingsService.getSettings()).thenReturn(AssociationSettings(paymentReminderIntervalDays = 15))
        whenever(invoiceRepository.findByStatusAndDueDateBefore(InvoiceStatus.SENT, today)).thenReturn(sent)
        whenever(invoiceRepository.findByStatus(InvoiceStatus.OVERDUE)).thenReturn(overdue)
    }

    @Test
    fun `the sweep marks a past-due SENT invoice overdue and reminds it the same day`() {
        val inv = dueInvoice(InvoiceStatus.SENT, "2026-11-16")
        // Marking it OVERDUE makes the next query return it.
        sweepWith(sent = listOf(inv), overdue = listOf(inv))
        whenever(emailService.sendPaymentReminder(any(), any())).thenReturn(true)

        val result = service.runDailySweep(today)

        assertEquals(InvoiceStatus.OVERDUE, inv.status)
        assertEquals(1, result.sent)
        assertNotNull(inv.lastReminderAt)
    }

    @Test
    fun `the sweep reminds an overdue invoice once the interval has passed`() {
        val inv = dueInvoice(InvoiceStatus.OVERDUE, "2026-10-01", lastReminder = "2026-11-05T09:00:00Z")
        sweepWith(overdue = listOf(inv))
        whenever(emailService.sendPaymentReminder(any(), any())).thenReturn(true)

        assertEquals(1, service.runDailySweep(today).sent)
    }

    @Test
    fun `the sweep leaves an overdue invoice alone before the interval has passed`() {
        val inv = dueInvoice(InvoiceStatus.OVERDUE, "2026-10-01", lastReminder = "2026-11-06T09:00:00Z")
        sweepWith(overdue = listOf(inv))

        val result = service.runDailySweep(today)

        assertEquals(0, result.sent)
        verify(emailService, never()).sendPaymentReminder(any(), any())
    }

    @Test
    fun `the sweep still marks invoices overdue when no email goes out`() {
        val inv = dueInvoice(InvoiceStatus.SENT, "2026-11-16")
        sweepWith(sent = listOf(inv), overdue = listOf(inv))
        whenever(emailService.sendPaymentReminder(any(), any())).thenReturn(false)

        service.runDailySweep(today)

        assertEquals(InvoiceStatus.OVERDUE, inv.status)
    }
}
