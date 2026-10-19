package pt.adcca.service

import java.math.BigDecimal
import java.time.Instant
import java.time.LocalDate
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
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
import pt.adcca.model.IfthenpayTransaction
import pt.adcca.model.Invoice
import pt.adcca.model.InvoiceStatus
import pt.adcca.model.Parent
import pt.adcca.model.PaymentMethod
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.InvoiceRepository

@ExtendWith(MockitoExtension::class)
@MockitoSettings(strictness = Strictness.LENIENT)
class InvoiceDeliveryServiceTest {

    private lateinit var service: InvoiceDeliveryService

    @Mock
    private lateinit var paymentNoticeService: PaymentNoticeService
    @Mock
    private lateinit var emailService: EmailService
    @Mock
    private lateinit var invoiceRepository: InvoiceRepository
    @Mock
    private lateinit var receiptNumberService: ReceiptNumberService
    @Mock
    private lateinit var receiptPdfService: ReceiptPdfService
    @Mock
    private lateinit var settingsService: SettingsService

    @org.junit.jupiter.api.BeforeEach
    fun setUp() {
        service = InvoiceDeliveryService(
            paymentNoticeService, emailService, invoiceRepository, receiptNumberService,
            receiptPdfService, settingsService,
        )
        whenever(settingsService.getSettings()).thenReturn(AssociationSettings(paymentDueDays = 8))
    }

    private fun invoice(): Invoice {
        val parent = Parent(name = "Maria", email = "m@t.com", relation = ParentRelation.MAE)
        parent.id = UUID.randomUUID()
        parent.createdAt = Instant.now()
        parent.updatedAt = Instant.now()
        val inv = Invoice(
            parent = parent, referenceMonth = "2026-10",
            grossAmount = BigDecimal("50.00"), netAmount = BigDecimal("50.00"),
        )
        inv.id = UUID.randomUUID()
        return inv
    }

    @Test
    fun `sets the due date, sends the payment email and marks the invoice sent`() {
        val inv = invoice()
        whenever(invoiceRepository.save(any<Invoice>())).thenAnswer { it.arguments[0] }

        val result = service.deliver(inv)

        assertEquals(LocalDate.now().plusDays(8), result.dueDate)
        assertEquals(InvoiceStatus.SENT, result.status)
        assertNotNull(result.sentAt)
        verify(paymentNoticeService).sendPaymentEmail(inv)
        verify(invoiceRepository).save(inv)
    }

    @Test
    fun `a fully credited invoice is settled with a receipt instead of a payment request`() {
        val inv = invoice().apply {
            creditApplied = BigDecimal("50.00")
            netAmount = BigDecimal.ZERO
        }
        whenever(receiptNumberService.assign(inv)).thenAnswer { inv.receiptNumber = "R-2026-1"; "R-2026-1" }
        whenever(receiptPdfService.generate(inv)).thenReturn(byteArrayOf(1))
        whenever(invoiceRepository.save(any<Invoice>())).thenAnswer { it.arguments[0] }

        val result = service.deliver(inv)

        assertEquals(InvoiceStatus.PAID, result.status)
        assertNotNull(result.paidAt)
        assertEquals("R-2026-1", result.receiptNumber)
        verify(paymentNoticeService, never()).sendPaymentEmail(any())
        verify(emailService).sendReceiptEmailWithPdf(eq(inv), eq(inv.parent), any(), eq("R-2026-1"))
    }
}
