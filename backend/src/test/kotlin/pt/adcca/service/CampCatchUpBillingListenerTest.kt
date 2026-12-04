package pt.adcca.service

import java.math.BigDecimal
import java.time.LocalDate
import java.util.UUID
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.mockito.Mock
import org.mockito.junit.jupiter.MockitoExtension
import org.mockito.junit.jupiter.MockitoSettings
import org.mockito.kotlin.any
import org.mockito.kotlin.never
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
class CampCatchUpBillingListenerTest {

    @Mock
    private lateinit var settingsService: SettingsService
    @Mock
    private lateinit var invoiceGenerationService: InvoiceGenerationService
    @Mock
    private lateinit var invoiceDeliveryService: InvoiceDeliveryService
    @Mock
    private lateinit var invoiceRepository: pt.adcca.repository.InvoiceRepository

    // Runs each step at once, as the real one would in its own transaction.
    private val transactionManager = org.mockito.Mockito.mock(
        org.springframework.transaction.PlatformTransactionManager::class.java,
    ).also {
        whenever(it.getTransaction(org.mockito.kotlin.anyOrNull()))
            .thenReturn(org.springframework.transaction.support.SimpleTransactionStatus())
    }

    private val listener by lazy {
        CampCatchUpBillingListener(
            settingsService, invoiceGenerationService, invoiceDeliveryService, invoiceRepository, transactionManager,
            TestClock(),
        )
    }

    private val paymentDay = 8

    private fun event(billingMonth: String) =
        CampEnrollmentConfirmedEvent(CampProgram.COLONIAS, UUID.randomUUID(), billingMonth)

    private fun invoice() = Invoice(
        parent = Parent(name = "Maria", email = "m@t.com", relation = ParentRelation.MAE),
        referenceMonth = "2026-07",
        grossAmount = BigDecimal("130.00"),
        netAmount = BigDecimal("130.00"),
        offCycle = true,
    ).also { it.id = UUID.randomUUID() }

    /** The delivery step re-reads the invoice; this is the copy it gets. */
    private fun reread(invoice: Invoice): Invoice = Invoice(
        parent = invoice.parent,
        referenceMonth = invoice.referenceMonth,
        grossAmount = invoice.grossAmount,
        netAmount = invoice.netAmount,
        offCycle = true,
    ).also { copy ->
        copy.id = invoice.id
        whenever(invoiceRepository.findById(invoice.id!!)).thenReturn(java.util.Optional.of(copy))
    }

    @BeforeEach
    fun stubSettings() {
        whenever(settingsService.getSettings()).thenReturn(AssociationSettings().also { it.paymentDayOfMonth = paymentDay })
    }

    @Test
    fun `a place billed in a future month waits for that month's run`() {
        listener.handle(event("2026-08"), LocalDate.of(2026, 7, 20))

        verify(invoiceGenerationService, never()).generateCatchUpForCamp(any())
    }

    @Test
    fun `a place confirmed before this month's run waits for it`() {
        listener.handle(event("2026-07"), LocalDate.of(2026, 7, paymentDay - 1))

        verify(invoiceGenerationService, never()).generateCatchUpForCamp(any())
    }

    @Test
    fun `a place confirmed after its month's run is billed off-cycle`() {
        val confirmed = event("2026-07")
        val invoice = invoice()
        whenever(invoiceGenerationService.generateCatchUpForCamp(confirmed)).thenReturn(invoice)
        val fresh = reread(invoice)

        listener.handle(confirmed, LocalDate.of(2026, 7, 20))

        // Delivered from the copy read in its own transaction, not the detached generated one.
        verify(invoiceDeliveryService).deliver(org.mockito.kotlin.same(fresh), org.mockito.kotlin.isNull())
    }

    @Test
    fun `a place whose billing month is already past is billed off-cycle`() {
        val confirmed = event("2026-06")
        val invoice = invoice()
        whenever(invoiceGenerationService.generateCatchUpForCamp(confirmed)).thenReturn(invoice)
        val fresh = reread(invoice)

        listener.handle(confirmed, LocalDate.of(2026, 7, 2))

        verify(invoiceDeliveryService).deliver(org.mockito.kotlin.same(fresh), org.mockito.kotlin.isNull())
    }
}
