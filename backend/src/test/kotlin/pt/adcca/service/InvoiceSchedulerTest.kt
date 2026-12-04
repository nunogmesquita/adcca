package pt.adcca.service

import ch.qos.logback.classic.Logger
import ch.qos.logback.classic.spi.ILoggingEvent
import ch.qos.logback.core.read.ListAppender
import java.math.BigDecimal
import java.time.Clock
import java.time.Instant
import java.time.LocalDate
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.mockito.InjectMocks
import org.mockito.Mock
import org.mockito.Spy
import org.mockito.junit.jupiter.MockitoExtension
import org.mockito.junit.jupiter.MockitoSettings
import org.mockito.kotlin.any
import org.mockito.kotlin.anyOrNull
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import org.mockito.quality.Strictness
import pt.adcca.TestClock
import pt.adcca.model.AssociationSettings
import pt.adcca.model.Invoice
import pt.adcca.model.InvoiceStatus
import pt.adcca.model.Parent
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.InvoiceRepository
import pt.adcca.repository.ParentRepository

@ExtendWith(MockitoExtension::class)
@MockitoSettings(strictness = Strictness.LENIENT)
class InvoiceSchedulerTest {

    @Spy
    private var clock: Clock = TestClock()

    @InjectMocks
    private lateinit var scheduler: InvoiceScheduler

    @Mock
    private lateinit var settingsService: SettingsService
    @Mock
    private lateinit var parentRepository: ParentRepository
    @Mock
    private lateinit var invoiceGenerationService: InvoiceGenerationService
    @Mock
    private lateinit var invoiceDeliveryService: InvoiceDeliveryService
    @Mock
    private lateinit var invoiceRepository: InvoiceRepository

    private fun createParent(): Parent {
        val p = Parent(name = "Maria", email = "m@t.com", relation = ParentRelation.MAE)
        p.id = UUID.randomUUID()
        p.createdAt = Instant.now()
        p.updatedAt = Instant.now()
        return p
    }

    private fun createInvoice(parent: Parent): Invoice {
        val inv = Invoice(
            parent = parent, referenceMonth = "2026-10",
            grossAmount = BigDecimal("50.00"), netAmount = BigDecimal("50.00"),
        )
        inv.id = UUID.randomUUID()
        inv.createdAt = Instant.now()
        inv.updatedAt = Instant.now()
        return inv
    }

    private fun settingsWithDay(day: Int) {
        val settings = AssociationSettings()
        settings.paymentDayOfMonth = day
        whenever(settingsService.getSettings()).thenReturn(settings)
    }

    @Test
    fun `skips before the payment day`() {
        settingsWithDay(8)

        scheduler.runForDate(LocalDate.of(2026, 10, 7))

        verify(parentRepository, never()).findAll()
    }

    @Test
    fun `generates and delivers invoice on payment day`() {
        settingsWithDay(8)
        val parent = createParent()
        val invoice = createInvoice(parent)

        whenever(parentRepository.findAll()).thenReturn(listOf(parent))
        whenever(invoiceGenerationService.generateForParent(parent.id!!, "2026-10")).thenReturn(invoice)

        scheduler.runForDate(LocalDate.of(2026, 10, 8))

        verify(invoiceGenerationService).generateForParent(parent.id!!, "2026-10")
        verify(invoiceDeliveryService).deliver(invoice)
    }

    @Test
    fun `skips parent when invoice generation returns null`() {
        settingsWithDay(8)
        val parent = createParent()

        whenever(parentRepository.findAll()).thenReturn(listOf(parent))
        whenever(invoiceGenerationService.generateForParent(parent.id!!, "2026-10")).thenReturn(null)

        scheduler.runForDate(LocalDate.of(2026, 10, 8))

        verify(invoiceDeliveryService, never()).deliver(any(), anyOrNull())
    }

    @Test
    fun `continues processing other parents when one fails`() {
        settingsWithDay(8)
        val parent1 = createParent()
        val parent2 = createParent()
        val invoice2 = createInvoice(parent2)

        whenever(parentRepository.findAll()).thenReturn(listOf(parent1, parent2))
        whenever(invoiceGenerationService.generateForParent(parent1.id!!, "2026-10"))
            .thenThrow(RuntimeException("DB error"))
        whenever(invoiceGenerationService.generateForParent(parent2.id!!, "2026-10"))
            .thenReturn(invoice2)

        scheduler.runForDate(LocalDate.of(2026, 10, 8))

        // Parent2 still processed despite parent1 failure.
        verify(invoiceDeliveryService).deliver(invoice2)
    }

    @Test
    fun `after the payment day it bills only parents still without an invoice and delivers drafts`() {
        settingsWithDay(8)
        val sent = createParent()
        val missing = createParent()
        val draft = createParent()
        val sentInvoice = createInvoice(sent).also { it.status = InvoiceStatus.SENT }
        val draftInvoice = createInvoice(draft)
        val newInvoice = createInvoice(missing)
        whenever(parentRepository.findAll()).thenReturn(listOf(sent, missing, draft))
        whenever(invoiceRepository.findLiveRegular(sent.id!!, "2026-10")).thenReturn(sentInvoice)
        whenever(invoiceRepository.findLiveRegular(draft.id!!, "2026-10")).thenReturn(draftInvoice)
        whenever(invoiceGenerationService.generateForParent(missing.id!!, "2026-10")).thenReturn(newInvoice)

        val result = scheduler.runForDate(LocalDate.of(2026, 10, 15))

        verify(invoiceGenerationService, never()).generateForParent(sent.id!!, "2026-10")
        verify(invoiceDeliveryService, never()).deliver(sentInvoice)
        verify(invoiceDeliveryService).deliver(newInvoice)
        verify(invoiceDeliveryService).deliverById(draftInvoice.id!!)
        assertEquals(2, result!!.generated)
    }

    private fun completionLinesDuring(block: () -> Unit): Int {
        val logger = org.slf4j.LoggerFactory.getLogger(InvoiceScheduler::class.java) as Logger
        val appender = ListAppender<ILoggingEvent>().also { it.start() }
        logger.addAppender(appender)
        try {
            block()
        } finally {
            logger.detachAppender(appender)
        }
        return appender.list.count { it.formattedMessage == InvoiceScheduler.RUN_COMPLETED_MARKER }
    }

    @Test
    fun `logs the completion marker on a day that is not payment day`() {
        // A day of month that today can never be, so run() takes the skip path.
        settingsWithDay(if (TestClock.TODAY.dayOfMonth == 1) 2 else 1)

        assertEquals(1, completionLinesDuring { scheduler.run() })
    }

    @Test
    fun `does not log the completion marker when the run fails`() {
        whenever(settingsService.getSettings()).thenThrow(IllegalStateException("db down"))

        assertEquals(
            0,
            completionLinesDuring {
                assertThrows(IllegalStateException::class.java) { scheduler.run() }
            },
        )
    }
}
