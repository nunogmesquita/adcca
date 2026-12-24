package pt.adcca.service

import java.math.BigDecimal
import java.time.Clock
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.mockito.kotlin.any
import org.mockito.kotlin.eq
import org.mockito.kotlin.mock
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import pt.adcca.config.IfthenpayProperties
import pt.adcca.model.AssociationSettings
import pt.adcca.model.IfthenpayTransaction
import pt.adcca.model.Invoice
import pt.adcca.model.InvoiceStatus
import pt.adcca.model.Parent
import pt.adcca.model.PaymentMethod
import pt.adcca.model.TransactionStatus
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.IfthenpayTransactionRepository

class PaymentInstrumentServiceTest {

    private val client: IfthenpayClient = mock()
    private val repository: IfthenpayTransactionRepository = mock()
    private val settingsService: SettingsService = mock()
    private val zone = ZoneId.of("Europe/Lisbon")
    // 2026-11-10 12:00 Lisbon
    private val clock = Clock.fixed(Instant.parse("2026-11-10T12:00:00Z"), zone)

    private fun service(enabled: Boolean = true) =
        PaymentInstrumentService(IfthenpayProperties(enabled = enabled), client, repository, settingsService, clock)

    private val invoice = Invoice(
        parent = Parent(name = "Maria", email = "m@t.com", relation = ParentRelation.MAE),
        referenceMonth = "2026-11",
        grossAmount = BigDecimal("50.00"),
        netAmount = BigDecimal("50.00"),
        status = InvoiceStatus.SENT,
    ).apply {
        id = UUID.randomUUID()
        dueDate = LocalDate.of(2026, 11, 16)
    }

    private var orderSeq = 100_000L

    @BeforeEach
    fun setUp() {
        whenever(settingsService.getSettings()).thenReturn(AssociationSettings(paymentGraceDays = 30))
        whenever(repository.nextOrderId()).thenAnswer { orderSeq++ }
        whenever(repository.save(any<IfthenpayTransaction>())).thenAnswer { it.arguments[0] }
        whenever(repository.findAllByInvoiceIdAndStatus(invoice.id!!, TransactionStatus.PENDING)).thenReturn(emptyList())
        whenever(client.createMultibancoReference(any(), any(), any(), any()))
            .thenReturn(MultibancoReference("12537", "598026190", "req-1"))
        whenever(client.createMbwayPayByLink(any(), any(), any(), any()))
            .thenReturn(MbwayPayByLink("https://pinpay.pt/abc", "0210021629"))
    }

    private fun pending(method: PaymentMethod, amount: String = "50.00", expiresAt: String = "2026-12-17T00:00:00Z") =
        IfthenpayTransaction(
            invoice = invoice, orderId = "9", method = method, amount = BigDecimal(amount),
            expiresAt = Instant.parse(expiresAt),
        )

    @Test
    fun `issues a reference and a link valid until the due date plus the grace days`() {
        val pair = service().ensureLivePair(invoice)

        // 2026-11-16 + 30 days = 2026-12-16; today is 2026-11-10 -> 36 days
        verify(client).createMultibancoReference(eq("100000"), eq(BigDecimal("50.00")), any(), eq(36L))
        verify(client).createMbwayPayByLink(eq("100001"), eq(BigDecimal("50.00")), any(), eq(LocalDate.of(2026, 12, 16)))
        val mb = pair.multibanco!!
        assertEquals("12537", mb.entity)
        assertEquals("598026190", mb.reference)
        assertEquals("https://pinpay.pt/abc", pair.mbwayLink!!.payLinkUrl)
        assertEquals(Instant.parse("2026-12-17T00:00:00Z"), mb.expiresAt)
        assertEquals("https://pinpay.pt/abc", invoice.payLinkUrl)
    }

    @Test
    fun `does nothing while ifthenpay is disabled`() {
        val pair = service(enabled = false).ensureLivePair(invoice)

        assertNull(pair.multibanco)
        assertNull(pair.mbwayLink)
        verify(client, never()).createMultibancoReference(any(), any(), any(), any())
    }

    @Test
    fun `reuses a pending instrument that is unexpired and for the same amount`() {
        val mb = pending(PaymentMethod.MULTIBANCO)
        val link = pending(PaymentMethod.MBWAY_LINK).apply { payLinkUrl = "https://pinpay.pt/old" }
        whenever(repository.findAllByInvoiceIdAndStatus(invoice.id!!, TransactionStatus.PENDING)).thenReturn(listOf(mb, link))

        val pair = service().ensureLivePair(invoice)

        assertEquals(mb, pair.multibanco)
        assertEquals(link, pair.mbwayLink)
        verify(client, never()).createMultibancoReference(any(), any(), any(), any())
        verify(client, never()).createMbwayPayByLink(any(), any(), any(), any())
        assertEquals("https://pinpay.pt/old", invoice.payLinkUrl)
    }

    @Test
    fun `supersedes an instrument issued for a different amount`() {
        val old = pending(PaymentMethod.MULTIBANCO, amount = "40.00")
        whenever(repository.findAllByInvoiceIdAndStatus(invoice.id!!, TransactionStatus.PENDING)).thenReturn(listOf(old))

        val pair = service().ensureLivePair(invoice)

        assertEquals(TransactionStatus.SUPERSEDED, old.status)
        assertNotNull(pair.multibanco)
        assertEquals(BigDecimal("50.00"), pair.multibanco!!.amount)
    }

    @Test
    fun `marks an instrument past its expiry as expired and issues a new one`() {
        val old = pending(PaymentMethod.MBWAY_LINK, expiresAt = "2026-11-09T00:00:00Z")
        whenever(repository.findAllByInvoiceIdAndStatus(invoice.id!!, TransactionStatus.PENDING)).thenReturn(listOf(old))

        service().ensureLivePair(invoice)

        assertEquals(TransactionStatus.EXPIRED, old.status)
        verify(client).createMbwayPayByLink(any(), any(), any(), any())
    }

    @Test
    fun `with invoices on our page it leads there and makes no MB WAY link`() {
        whenever(settingsService.getSettings())
            .thenReturn(AssociationSettings(paymentGraceDays = 30, invoicesOnPaymentPage = true))

        val pair = service().ensureLivePair(invoice)

        val page = "http://localhost:5173/pagar/${invoice.paymentToken}"
        assertNotNull(pair.multibanco)
        assertNull(pair.mbwayLink)
        assertEquals(page, pair.pageUrl)
        assertEquals(page, pair.payUrl)
        assertEquals(page, invoice.payLinkUrl)
        verify(client, never()).createMbwayPayByLink(any(), any(), any(), any())
    }

    @Test
    fun `with invoices on our page a link already sent stays payable while its amount is right`() {
        whenever(settingsService.getSettings())
            .thenReturn(AssociationSettings(paymentGraceDays = 30, invoicesOnPaymentPage = true))
        val sent = pending(PaymentMethod.MBWAY_LINK)
        val otherAmount = pending(PaymentMethod.MBWAY_LINK, amount = "40.00")
        val request = pending(PaymentMethod.MBWAY_DIRECT, amount = "40.00")
        whenever(repository.findAllByInvoiceIdAndStatus(invoice.id!!, TransactionStatus.PENDING))
            .thenReturn(listOf(sent, otherAmount, request))

        service().ensureLivePair(invoice)

        assertEquals(TransactionStatus.PENDING, sent.status)
        assertEquals(TransactionStatus.SUPERSEDED, otherAmount.status)
        assertEquals(TransactionStatus.PENDING, request.status)
    }

    @Test
    fun `an ifthenpay failure on one method does not stop the other`() {
        whenever(client.createMultibancoReference(any(), any(), any(), any())).thenThrow(IfthenpayException("down"))

        val pair = service().ensureLivePair(invoice)

        assertNull(pair.multibanco)
        assertNotNull(pair.mbwayLink)
    }

    @Test
    fun `uses today as the base when the invoice has no due date or the due date has passed`() {
        invoice.dueDate = null

        service().ensureLivePair(invoice)

        verify(client).createMultibancoReference(any(), any(), any(), eq(30L))
        invoice.dueDate = LocalDate.of(2026, 11, 16)
    }

    @Test
    fun `supersedePending marks every pending instrument`() {
        val a = pending(PaymentMethod.MULTIBANCO)
        val b = pending(PaymentMethod.MBWAY_LINK)
        whenever(repository.findAllByInvoiceIdAndStatus(invoice.id!!, TransactionStatus.PENDING)).thenReturn(listOf(a, b))

        service().supersedePending(invoice)

        assertEquals(TransactionStatus.SUPERSEDED, a.status)
        assertEquals(TransactionStatus.SUPERSEDED, b.status)
    }
}
