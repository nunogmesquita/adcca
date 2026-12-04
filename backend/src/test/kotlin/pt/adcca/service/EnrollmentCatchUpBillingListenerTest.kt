package pt.adcca.service

import java.math.BigDecimal
import java.time.Instant
import java.time.LocalDate
import java.util.UUID
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.mockito.Mock
import org.mockito.junit.jupiter.MockitoExtension
import org.mockito.junit.jupiter.MockitoSettings
import org.mockito.kotlin.any
import org.mockito.kotlin.anyOrNull
import org.mockito.kotlin.eq
import org.mockito.kotlin.never
import org.mockito.kotlin.times
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import org.mockito.quality.Strictness
import pt.adcca.TestClock
import pt.adcca.model.AssociationSettings
import pt.adcca.model.Invoice
import pt.adcca.model.Parent
import pt.adcca.model.enums.ParentRelation

@ExtendWith(MockitoExtension::class)
@MockitoSettings(strictness = Strictness.LENIENT)
class EnrollmentCatchUpBillingListenerTest {

    @Mock
    private lateinit var settingsService: SettingsService
    @Mock
    private lateinit var invoiceGenerationService: InvoiceGenerationService
    @Mock
    private lateinit var invoiceDeliveryService: InvoiceDeliveryService

    // Runs each step at once, as the real one would in its own transaction.
    private val transactionManager = org.mockito.Mockito.mock(
        org.springframework.transaction.PlatformTransactionManager::class.java,
    ).also {
        whenever(it.getTransaction(anyOrNull()))
            .thenReturn(org.springframework.transaction.support.SimpleTransactionStatus())
    }

    private val listener by lazy {
        EnrollmentCatchUpBillingListener(settingsService, invoiceGenerationService, invoiceDeliveryService, transactionManager, TestClock())
    }

    private fun settingsWithDay(day: Int) {
        val settings = AssociationSettings()
        settings.paymentDayOfMonth = day
        whenever(settingsService.getSettings()).thenReturn(settings)
    }

    private fun invoice(): Invoice {
        val parent = Parent(name = "Maria", email = "m@t.com", relation = ParentRelation.MAE)
        parent.id = UUID.randomUUID()
        parent.createdAt = Instant.now()
        parent.updatedAt = Instant.now()
        val inv = Invoice(
            parent = parent, referenceMonth = "2026-10",
            grossAmount = BigDecimal("40.00"), netAmount = BigDecimal("40.00"), offCycle = true,
        )
        inv.id = UUID.randomUUID()
        return inv
    }

    @Test
    fun `does nothing when enrollments activate before the payment day`() {
        settingsWithDay(8)

        listener.handle(EnrollmentsActivatedEvent(listOf(UUID.randomUUID())), LocalDate.of(2026, 10, 7))

        verify(invoiceGenerationService, never()).generateCatchUpForEnrollments(any(), any())
        verify(invoiceDeliveryService, never()).deliverById(any())
    }

    @Test
    fun `generates and delivers one catch-up invoice for enrollments activated together`() {
        settingsWithDay(8)
        val ids = listOf(UUID.randomUUID(), UUID.randomUUID())
        val inv = invoice()
        whenever(invoiceGenerationService.generateCatchUpForEnrollments(ids, "2026-10")).thenReturn(listOf(inv))

        listener.handle(EnrollmentsActivatedEvent(ids), LocalDate.of(2026, 10, 20))

        verify(invoiceGenerationService).generateCatchUpForEnrollments(ids, "2026-10")
        verify(invoiceDeliveryService, times(1)).deliverById(inv.id!!)
    }

    @Test
    fun `a failed delivery keeps the invoice and still sends the other parents' invoices`() {
        settingsWithDay(8)
        val ids = listOf(UUID.randomUUID(), UUID.randomUUID())
        val failing = invoice()
        val other = invoice()
        whenever(invoiceGenerationService.generateCatchUpForEnrollments(ids, "2026-10")).thenReturn(listOf(failing, other))
        whenever(invoiceDeliveryService.deliverById(failing.id!!)).thenThrow(RuntimeException("SES down"))

        // Must not throw: the generated invoice is already committed, and the daily run sends it.
        listener.handle(EnrollmentsActivatedEvent(ids), LocalDate.of(2026, 10, 20))

        verify(invoiceDeliveryService).deliverById(other.id!!)
    }

    @Test
    fun `does not deliver when there is nothing to bill`() {
        settingsWithDay(8)
        val ids = listOf(UUID.randomUUID())
        whenever(invoiceGenerationService.generateCatchUpForEnrollments(eq(ids), any())).thenReturn(emptyList())

        listener.handle(EnrollmentsActivatedEvent(ids), LocalDate.of(2026, 10, 20))

        verify(invoiceDeliveryService, never()).deliverById(any())
    }

    @Test
    fun `swallows generation failures so the enrollment is not affected`() {
        settingsWithDay(8)
        val ids = listOf(UUID.randomUUID())
        whenever(invoiceGenerationService.generateCatchUpForEnrollments(eq(ids), any()))
            .thenThrow(RuntimeException("boom"))

        // Must not throw.
        listener.handle(EnrollmentsActivatedEvent(ids), LocalDate.of(2026, 10, 20))

        verify(invoiceDeliveryService, never()).deliverById(any())
    }

    @Test
    fun `bills on the payment day itself, since the 08h00 run may be over`() {
        settingsWithDay(8)
        val ids = listOf(UUID.randomUUID())

        listener.handle(EnrollmentsActivatedEvent(ids), LocalDate.of(2026, 10, 8))

        verify(invoiceGenerationService).generateCatchUpForEnrollments(ids, "2026-10")
    }
}
