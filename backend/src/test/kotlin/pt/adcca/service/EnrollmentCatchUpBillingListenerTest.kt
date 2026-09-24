package pt.adcca.service

import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.mockito.InjectMocks
import org.mockito.Mock
import org.mockito.junit.jupiter.MockitoExtension
import org.mockito.junit.jupiter.MockitoSettings
import org.mockito.kotlin.any
import org.mockito.kotlin.eq
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import org.mockito.quality.Strictness
import pt.adcca.model.AssociationSettings
import pt.adcca.model.Invoice
import pt.adcca.model.Parent
import pt.adcca.model.enums.ParentRelation
import java.math.BigDecimal
import java.time.Instant
import java.time.LocalDate
import java.util.UUID

@ExtendWith(MockitoExtension::class)
@MockitoSettings(strictness = Strictness.LENIENT)
class EnrollmentCatchUpBillingListenerTest {

    @InjectMocks
    private lateinit var listener: EnrollmentCatchUpBillingListener

    @Mock
    private lateinit var settingsService: SettingsService
    @Mock
    private lateinit var invoiceGenerationService: InvoiceGenerationService
    @Mock
    private lateinit var invoiceDeliveryService: InvoiceDeliveryService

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
    fun `does nothing when enrollment activates on or before the payment day`() {
        settingsWithDay(8)
        val enrollmentId = UUID.randomUUID()

        listener.handle(EnrollmentActivatedEvent(enrollmentId), LocalDate.of(2026, 10, 8))

        verify(invoiceGenerationService, never()).generateCatchUpForEnrollment(any(), any())
        verify(invoiceDeliveryService, never()).deliver(any())
    }

    @Test
    fun `generates and delivers a catch-up invoice after the payment day`() {
        settingsWithDay(8)
        val enrollmentId = UUID.randomUUID()
        val inv = invoice()
        whenever(invoiceGenerationService.generateCatchUpForEnrollment(enrollmentId, "2026-10")).thenReturn(inv)

        listener.handle(EnrollmentActivatedEvent(enrollmentId), LocalDate.of(2026, 10, 20))

        verify(invoiceGenerationService).generateCatchUpForEnrollment(enrollmentId, "2026-10")
        verify(invoiceDeliveryService).deliver(inv)
    }

    @Test
    fun `does not deliver when there is nothing to bill`() {
        settingsWithDay(8)
        val enrollmentId = UUID.randomUUID()
        whenever(invoiceGenerationService.generateCatchUpForEnrollment(eq(enrollmentId), any())).thenReturn(null)

        listener.handle(EnrollmentActivatedEvent(enrollmentId), LocalDate.of(2026, 10, 20))

        verify(invoiceDeliveryService, never()).deliver(any())
    }

    @Test
    fun `swallows generation failures so the enrollment is not affected`() {
        settingsWithDay(8)
        val enrollmentId = UUID.randomUUID()
        whenever(invoiceGenerationService.generateCatchUpForEnrollment(eq(enrollmentId), any()))
            .thenThrow(RuntimeException("boom"))

        // Must not throw.
        listener.handle(EnrollmentActivatedEvent(enrollmentId), LocalDate.of(2026, 10, 20))

        verify(invoiceDeliveryService, never()).deliver(any())
    }
}
