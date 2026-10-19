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
    private lateinit var paymentInstrumentService: PaymentInstrumentService
    @Mock
    private lateinit var emailService: EmailService
    @Mock
    private lateinit var invoiceRepository: InvoiceRepository
    @Mock
    private lateinit var receiptNumberService: ReceiptNumberService
    @Mock
    private lateinit var receiptPdfService: ReceiptPdfService
    @Mock
    private lateinit var paymentNoteNumberService: PaymentNoteNumberService
    @Mock
    private lateinit var settingsService: SettingsService

    @org.junit.jupiter.api.BeforeEach
    fun setUp() {
        service = InvoiceDeliveryService(
            paymentInstrumentService, emailService, invoiceRepository, receiptNumberService,
            receiptPdfService, paymentNoteNumberService, settingsService,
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

    private fun link(inv: Invoice, url: String) = IfthenpayTransaction(
        invoice = inv, orderId = "1", method = PaymentMethod.MBWAY_LINK, amount = inv.netAmount, payLinkUrl = url,
    )

    @Test
    fun `sets the due date and payment note number before issuing the instruments`() {
        val inv = invoice()
        whenever(paymentInstrumentService.ensureLivePair(inv)).thenReturn(PaymentInstruments(null, null))
        whenever(invoiceRepository.save(any<Invoice>())).thenAnswer { it.arguments[0] }
        val order = org.mockito.Mockito.inOrder(paymentNoteNumberService, paymentInstrumentService)

        val result = service.deliver(inv)

        assertEquals(LocalDate.now().plusDays(8), result.dueDate)
        order.verify(paymentNoteNumberService).assign(inv)
        order.verify(paymentInstrumentService).ensureLivePair(inv)
    }

    @Test
    fun `creates pay link, emails it, and marks the invoice sent`() {
        val inv = invoice()
        whenever(paymentInstrumentService.ensureLivePair(inv)).thenReturn(PaymentInstruments(null, link(inv, "https://pay.link/123")))
        whenever(invoiceRepository.save(any<Invoice>())).thenAnswer { it.arguments[0] }

        val result = service.deliver(inv)

        verify(paymentInstrumentService).ensureLivePair(inv)
        verify(emailService).sendPaymentEmail(eq(inv), eq(inv.parent), eq("https://pay.link/123"))
        verify(invoiceRepository).save(inv)
        assertEquals(InvoiceStatus.SENT, result.status)
    }

    @Test
    fun `tolerates a missing pay link and still sends the email`() {
        val inv = invoice()
        whenever(paymentInstrumentService.ensureLivePair(inv)).thenReturn(PaymentInstruments(null, null))
        whenever(invoiceRepository.save(any<Invoice>())).thenAnswer { it.arguments[0] }

        val result = service.deliver(inv)

        verify(emailService).sendPaymentEmail(eq(inv), eq(inv.parent), eq(""))
        assertEquals(InvoiceStatus.SENT, result.status)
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
        verify(paymentInstrumentService, never()).ensureLivePair(any())
        verify(emailService, never()).sendPaymentEmail(any(), any(), any())
        verify(emailService).sendReceiptEmailWithPdf(eq(inv), eq(inv.parent), any(), eq("R-2026-1"))
    }
}
