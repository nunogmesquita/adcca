package pt.adcca.service

import java.math.BigDecimal
import java.time.Clock
import java.time.Instant
import java.time.LocalDateTime
import java.time.ZoneId
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.mockito.kotlin.any
import org.mockito.kotlin.anyOrNull
import org.mockito.kotlin.doReturn
import org.mockito.kotlin.eq
import org.mockito.kotlin.mock
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import org.springframework.transaction.PlatformTransactionManager
import org.springframework.transaction.support.SimpleTransactionStatus
import pt.adcca.config.IfthenpayProperties
import pt.adcca.error.BadRequestException
import pt.adcca.model.IfthenpayTransaction
import pt.adcca.model.Invoice
import pt.adcca.model.InvoiceStatus
import pt.adcca.model.Parent
import pt.adcca.model.PaymentMethod
import pt.adcca.model.TransactionStatus
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.IfthenpayTransactionRepository

class PaymentReconciliationServiceTest {

    private val client: IfthenpayClient = mock()
    private val repository: IfthenpayTransactionRepository = mock()
    private val settlement: PaymentSettlementService = mock()
    private val delivery: InvoiceDeliveryService = mock()
    private val zone = ZoneId.of("Europe/Lisbon")
    private val clock = Clock.fixed(Instant.parse("2026-10-17T09:00:00Z"), zone)

    private val transactionManager: PlatformTransactionManager = mock {
        on { getTransaction(anyOrNull()) } doReturn SimpleTransactionStatus()
    }

    private val service = PaymentReconciliationService(
        client, repository, settlement, delivery, IfthenpayProperties(reconciliationLookbackDays = 7),
        transactionManager, clock,
    )

    private val invoice = Invoice(
        parent = Parent(name = "Maria", email = "m@t.com", relation = ParentRelation.MAE),
        referenceMonth = "2026-10", grossAmount = BigDecimal("50.00"), netAmount = BigDecimal("50.00"),
        status = InvoiceStatus.SENT,
    ).apply { id = UUID.randomUUID() }

    private fun multibanco(status: TransactionStatus = TransactionStatus.PENDING) = IfthenpayTransaction(
        invoice = invoice, orderId = "100001", method = PaymentMethod.MULTIBANCO, amount = BigDecimal("50.00"),
        entity = "12537", reference = "598026190", status = status, requestId = "req-1",
    )

    private fun listed(
        orderId: String = "100001",
        entity: String = "MB",
        amount: String = "50",
        reference: String? = "598026190",
    ) = ListedPayment(entity, reference, BigDecimal(amount), orderId, Instant.parse("2026-10-16T09:30:00Z"))

    private fun given(vararg payments: ListedPayment, instruments: List<IfthenpayTransaction> = emptyList()) {
        whenever(client.listPayments(any(), any())).thenReturn(payments.toList())
        whenever(repository.findAllByOrderIdIn(any())).thenReturn(instruments)
    }

    @Test
    fun `settles a payment whose callback never arrived and sends the receipt`() {
        given(listed(), instruments = listOf(multibanco()))
        whenever(settlement.settle(eq("100001"), eq(BigDecimal("50")), anyOrNull(), anyOrNull()))
            .thenReturn(SettlementResult(invoice, SettlementOutcome.PAID))

        val result = service.reconcile()

        assertEquals(1, result.paid)
        assertEquals(0, result.anomalies)
        verify(delivery).sendReceipt(invoice)
        // The listing has no request id; the matched instrument's own is passed on.
        verify(settlement).settle(eq("100001"), eq(BigDecimal("50")), anyOrNull(), eq("req-1"))
    }

    @Test
    fun `looks back the configured number of days from the start of that day`() {
        given()

        service.reconcile()

        verify(client).listPayments(
            eq(LocalDateTime.of(2026, 10, 10, 0, 0, 0)),
            eq(LocalDateTime.of(2026, 10, 17, 10, 0, 0)),
        )
    }

    @Test
    fun `ignores payments that are not ours`() {
        given(listed(orderId = "555"), instruments = emptyList())

        val result = service.reconcile()

        assertEquals(0, result.checked)
        verify(settlement, never()).settle(any(), any(), anyOrNull(), anyOrNull())
    }

    @Test
    fun `leaves already settled instruments alone`() {
        given(listed(), instruments = listOf(multibanco(TransactionStatus.PAID)))

        val result = service.reconcile()

        assertEquals(1, result.alreadySettled)
        verify(settlement, never()).settle(any(), any(), anyOrNull(), anyOrNull())
    }

    @Test
    fun `an order id match with a different amount, method or reference is an anomaly and not settled`() {
        given(
            listed(amount = "10"),
            listed(entity = "MBWAY"),
            listed(reference = "111111111"),
            instruments = listOf(multibanco()),
        )

        val result = service.reconcile()

        assertEquals(3, result.anomalies)
        verify(settlement, never()).settle(any(), any(), anyOrNull(), anyOrNull())
    }

    @Test
    fun `a rejected settlement is counted as an anomaly and the run continues`() {
        given(listed(), instruments = listOf(multibanco()))
        whenever(settlement.settle(any(), any(), anyOrNull(), anyOrNull())).thenThrow(BadRequestException("no"))

        assertEquals(1, service.reconcile().anomalies)
    }

    @Test
    fun `an unexpected error on one payment is counted as failed`() {
        given(listed(), instruments = listOf(multibanco()))
        whenever(settlement.settle(any(), any(), anyOrNull(), anyOrNull())).thenThrow(IllegalStateException("db"))

        assertEquals(1, service.reconcile().failed)
    }

    @Test
    fun `a duplicate payment that became credit is counted as credited`() {
        given(listed(), instruments = listOf(multibanco()))
        whenever(settlement.settle(any(), any(), anyOrNull(), anyOrNull()))
            .thenReturn(SettlementResult(invoice, SettlementOutcome.CREDITED))

        val result = service.reconcile()

        assertEquals(1, result.credited)
        verify(delivery, never()).sendReceipt(any())
    }

    @Test
    fun `refunds in the list are skipped`() {
        given(listed(amount = "-50"), instruments = listOf(multibanco()))

        assertEquals(0, service.reconcile().checked)
    }

    @Test
    fun `a settled instrument that ifthenpay does not list is an anomaly`() {
        val forged = multibanco(TransactionStatus.PAID).apply { orderId = "100009" }
        given(listed(), instruments = listOf(multibanco(TransactionStatus.PAID)))
        whenever(repository.findAllByStatusInAndPaidAtGreaterThanEqualAndPaidAtLessThan(any(), any(), any()))
            .thenReturn(listOf(multibanco(TransactionStatus.PAID), forged))

        val result = service.reconcile()

        assertEquals(1, result.anomalies)
        assertEquals(1, result.alreadySettled)
    }

    @Test
    fun `the unlisted check covers settled instruments from the window start up to the start of today`() {
        given()

        service.reconcile()

        verify(repository).findAllByStatusInAndPaidAtGreaterThanEqualAndPaidAtLessThan(
            eq(setOf(TransactionStatus.PAID, TransactionStatus.CREDITED)),
            eq(Instant.parse("2026-10-09T23:00:00Z")),
            eq(Instant.parse("2026-10-16T23:00:00Z")),
        )
    }
}
