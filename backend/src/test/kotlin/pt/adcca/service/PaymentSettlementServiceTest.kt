package pt.adcca.service

import jakarta.persistence.EntityManager
import java.math.BigDecimal
import java.time.Instant
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test
import org.mockito.kotlin.any
import org.mockito.kotlin.eq
import org.mockito.kotlin.mock
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import pt.adcca.TestClock
import pt.adcca.error.BadRequestException
import pt.adcca.model.IfthenpayTransaction
import pt.adcca.model.Invoice
import pt.adcca.model.InvoiceStatus
import pt.adcca.model.Parent
import pt.adcca.model.PaymentMethod
import pt.adcca.model.TransactionStatus
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.IfthenpayTransactionRepository
import pt.adcca.repository.InvoiceRepository

class PaymentSettlementServiceTest {

    private val transactionRepository: IfthenpayTransactionRepository = mock()
    private val invoiceRepository: InvoiceRepository = mock()
    private val failureRecorder: IfthenpayFailureRecorder = mock()
    private val receiptNumberService: ReceiptNumberService = mock()
    private val parentCreditService: ParentCreditService = mock()
    private val emailService: EmailService = mock()
    private val entityManager: EntityManager = mock()
    private val feriasRefundRepository: pt.adcca.repository.CampRefundRepository = mock()

    private val service = PaymentSettlementService(
        transactionRepository, invoiceRepository, failureRecorder, receiptNumberService,
        parentCreditService, emailService, entityManager, feriasRefundRepository, TestClock(),
        shopOrderRepository = mock(), shopOrderSettlement = mock(),
    )

    private val parent = Parent(name = "Maria", email = "m@t.com", relation = ParentRelation.MAE)
        .apply { id = UUID.randomUUID() }

    private fun invoice(status: InvoiceStatus = InvoiceStatus.SENT) = Invoice(
        parent = parent,
        referenceMonth = "2026-10",
        grossAmount = BigDecimal("50.00"),
        netAmount = BigDecimal("50.00"),
        status = status,
    ).apply { id = UUID.randomUUID() }

    private fun instrument(
        invoice: Invoice,
        amount: String = "50.00",
        status: TransactionStatus = TransactionStatus.PENDING,
        orderId: String = "100001",
        method: PaymentMethod = PaymentMethod.MULTIBANCO,
        requestId: String? = null,
    ) = IfthenpayTransaction(
        invoice = invoice, orderId = orderId, method = method,
        amount = BigDecimal(amount), status = status, requestId = requestId,
    ).apply { id = UUID.randomUUID() }

    private fun given(invoice: Invoice, vararg instruments: IfthenpayTransaction) {
        whenever(invoiceRepository.findByIdForUpdate(invoice.id!!)).thenReturn(invoice)
        instruments.forEach { whenever(transactionRepository.findByOrderId(it.orderId)).thenReturn(it) }
        whenever(transactionRepository.findAllByInvoiceIdAndStatus(invoice.id!!, TransactionStatus.PENDING))
            .thenReturn(instruments.filter { it.status == TransactionStatus.PENDING })
    }

    private fun settle(orderId: String = "100001", amount: String = "50.00", requestId: String? = "req-1") =
        service.settle(orderId, BigDecimal(amount), Instant.parse("2026-10-16T09:30:00Z"), requestId)

    @Test
    fun `an open invoice is marked paid with a receipt and the sibling instrument is superseded`() {
        val invoice = invoice()
        val paid = instrument(invoice)
        val sibling = instrument(invoice, orderId = "100002")
        given(invoice, paid, sibling)

        val result = settle()

        assertEquals(SettlementOutcome.PAID, result.outcome)
        assertEquals(InvoiceStatus.PAID, invoice.status)
        assertEquals(Instant.parse("2026-10-16T09:30:00Z"), invoice.paidAt)
        assertEquals(TransactionStatus.PAID, paid.status)
        assertEquals("req-1", paid.requestId)
        assertEquals(TransactionStatus.SUPERSEDED, sibling.status)
        verify(receiptNumberService).assign(invoice)
        verify(entityManager).refresh(paid)
    }

    @Test
    fun `an overdue invoice can be paid`() {
        val invoice = invoice(InvoiceStatus.OVERDUE)
        given(invoice, instrument(invoice))

        assertEquals(SettlementOutcome.PAID, settle().outcome)
    }

    @Test
    fun `a superseded instrument for the current amount still pays the invoice`() {
        val invoice = invoice()
        given(invoice, instrument(invoice, status = TransactionStatus.SUPERSEDED))

        assertEquals(SettlementOutcome.PAID, settle().outcome)
        assertEquals(InvoiceStatus.PAID, invoice.status)
    }

    @Test
    fun `an instrument for an old amount becomes credit and leaves the invoice open`() {
        val invoice = invoice().apply { netAmount = BigDecimal("40.00") }
        val old = instrument(invoice, amount = "50.00", status = TransactionStatus.SUPERSEDED)
        given(invoice, old)

        val result = settle()

        assertEquals(SettlementOutcome.CREDITED, result.outcome)
        assertEquals(InvoiceStatus.SENT, invoice.status)
        assertEquals(TransactionStatus.CREDITED, old.status)
        verify(parentCreditService).addCredit(eq(parent.id!!), eq(BigDecimal("50.00")), any())
        verify(receiptNumberService, never()).assign(any())
    }

    @Test
    fun `a late payment on a Férias invoice is owed back by hand, never credit`() {
        val invoice = invoice().apply { netAmount = BigDecimal("40.00") }
        val booking = org.mockito.kotlin.mock<pt.adcca.model.FeriasDesportivasEnrollment>()
        invoice.lineItems.add(
            pt.adcca.model.InvoiceLineItem(
                invoice = invoice, feriasDesportivasEnrollment = booking, description = "Férias",
                amount = BigDecimal("40.00"), type = pt.adcca.model.LineItemType.FERIAS_DESPORTIVAS,
            ),
        )
        given(invoice, instrument(invoice, amount = "50.00", status = TransactionStatus.SUPERSEDED))

        assertEquals(SettlementOutcome.CREDITED, settle().outcome)
        verify(feriasRefundRepository).save(any<pt.adcca.model.CampRefund>())
        verify(parentCreditService, never()).addCredit(any(), any(), any())
    }

    @Test
    fun `a late payment on a joint sibling Férias invoice is owed back to each child for their share`() {
        val invoice = invoice().apply { netAmount = BigDecimal("90.00") }
        val first = org.mockito.kotlin.mock<pt.adcca.model.FeriasDesportivasEnrollment>()
        val second = org.mockito.kotlin.mock<pt.adcca.model.FeriasDesportivasEnrollment>()
        listOf(first to "40.00", first to "20.00", second to "30.00").forEach { (booking, amount) ->
            invoice.lineItems.add(
                pt.adcca.model.InvoiceLineItem(
                    invoice = invoice, feriasDesportivasEnrollment = booking, description = "Férias",
                    amount = BigDecimal(amount), type = pt.adcca.model.LineItemType.FERIAS_DESPORTIVAS,
                ),
            )
        }
        given(invoice, instrument(invoice, amount = "50.00", status = TransactionStatus.SUPERSEDED))
        val saved = mutableListOf<pt.adcca.model.CampRefund>()
        whenever(feriasRefundRepository.save(any<pt.adcca.model.CampRefund>())).thenAnswer {
            (it.arguments[0] as pt.adcca.model.CampRefund).also(saved::add)
        }

        assertEquals(SettlementOutcome.CREDITED, settle().outcome)

        // 50 split 60:30 → 33.33 and what is left, 16.67.
        assertEquals(listOf(first, second), saved.map { it.feriasEnrollment })
        assertEquals(listOf(BigDecimal("33.33"), BigDecimal("16.67")), saved.map { it.amount })
    }

    @Test
    fun `a payment on an already paid invoice becomes credit and notifies the parent and club`() {
        val invoice = invoice(InvoiceStatus.PAID)
        val late = instrument(invoice)
        given(invoice, late)

        val result = settle()

        assertEquals(SettlementOutcome.CREDITED, result.outcome)
        assertEquals(TransactionStatus.CREDITED, late.status)
        verify(parentCreditService).addCredit(eq(parent.id!!), eq(BigDecimal("50.00")), any())
        verify(emailService).sendPaymentCredited(
            eq(invoice), eq(parent), eq(BigDecimal("50.00")), eq("MULTIBANCO"), eq("100001"), any(),
        )
    }

    @Test
    fun `a payment on a cancelled invoice becomes credit`() {
        val invoice = invoice(InvoiceStatus.CANCELLED)
        given(invoice, instrument(invoice))

        assertEquals(SettlementOutcome.CREDITED, settle().outcome)
        assertEquals(InvoiceStatus.CANCELLED, invoice.status)
    }

    @Test
    fun `a replay of a settled instrument changes nothing`() {
        val invoice = invoice(InvoiceStatus.PAID)
        given(invoice, instrument(invoice, status = TransactionStatus.PAID))

        assertEquals(SettlementOutcome.IGNORED, settle().outcome)
        verify(parentCreditService, never()).addCredit(any(), any(), any())
        verify(receiptNumberService, never()).assign(any())
    }

    @Test
    fun `a negative amount is a refund notice and is ignored`() {
        val invoice = invoice()
        val pending = instrument(invoice)
        given(invoice, pending)

        assertEquals(SettlementOutcome.IGNORED, settle(amount = "-50.00").outcome)
        assertEquals(TransactionStatus.PENDING, pending.status)
        assertEquals(InvoiceStatus.SENT, invoice.status)
    }

    @Test
    fun `an amount that differs from the instrument is rejected and recorded as failed`() {
        val invoice = invoice()
        given(invoice, instrument(invoice))

        assertThrows(BadRequestException::class.java) { settle(amount = "10.00") }

        verify(failureRecorder).markFailed("100001")
        assertEquals(InvoiceStatus.SENT, invoice.status)
        verify(invoiceRepository, never()).findByIdForUpdate(any())
    }

    @Test
    fun `an unknown order id is rejected`() {
        whenever(transactionRepository.findByOrderId("nope")).thenReturn(null)

        assertThrows(BadRequestException::class.java) { settle(orderId = "nope") }
    }

    @Test
    fun `the paid time falls back to now`() {
        val invoice = invoice()
        given(invoice, instrument(invoice))

        service.settle("100001", BigDecimal("50.00"), null, null)

        assertNotNull(invoice.paidAt)
    }

    @Test
    fun `a Multibanco callback with the issued request id pays the invoice`() {
        val invoice = invoice()
        given(invoice, instrument(invoice, requestId = "req-1"))

        assertEquals(SettlementOutcome.PAID, settle(requestId = "req-1").outcome)
    }

    @Test
    fun `a Multibanco callback with another or no request id is rejected and the instrument stays pending`() {
        listOf("req-forged", null).forEach { requestId ->
            val invoice = invoice()
            val issued = instrument(invoice, requestId = "req-1")
            given(invoice, issued)

            assertThrows(BadRequestException::class.java) { settle(requestId = requestId) }
            assertEquals(TransactionStatus.PENDING, issued.status)
            assertEquals(InvoiceStatus.SENT, invoice.status)
        }
        verify(failureRecorder, never()).markFailed(any())
    }

    @Test
    fun `an MB WAY callback needs no request id`() {
        val invoice = invoice()
        given(invoice, instrument(invoice, method = PaymentMethod.MBWAY_LINK))

        assertEquals(SettlementOutcome.PAID, settle(requestId = null).outcome)
    }
}
