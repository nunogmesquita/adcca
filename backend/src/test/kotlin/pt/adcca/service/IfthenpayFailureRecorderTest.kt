package pt.adcca.service

import java.math.BigDecimal
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.EnumSource
import org.mockito.kotlin.any
import org.mockito.kotlin.mock
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import pt.adcca.model.IfthenpayTransaction
import pt.adcca.model.Invoice
import pt.adcca.model.InvoiceStatus
import pt.adcca.model.Parent
import pt.adcca.model.PaymentMethod
import pt.adcca.model.TransactionStatus
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.IfthenpayTransactionRepository

class IfthenpayFailureRecorderTest {

    private val repository: IfthenpayTransactionRepository = mock()
    private val recorder = IfthenpayFailureRecorder(repository)

    private fun instrument(status: TransactionStatus) = IfthenpayTransaction(
        invoice = Invoice(
            parent = Parent(name = "Maria", email = "m@t.com", relation = ParentRelation.MAE),
            referenceMonth = "2026-10", grossAmount = BigDecimal("50.00"), netAmount = BigDecimal("50.00"),
            status = InvoiceStatus.SENT,
        ).apply { id = UUID.randomUUID() },
        orderId = "100001", method = PaymentMethod.MULTIBANCO, amount = BigDecimal("50.00"), status = status,
    )

    @ParameterizedTest
    @EnumSource(TransactionStatus::class, names = ["PENDING", "EXPIRED", "SUPERSEDED", "FAILED"])
    fun `marks an unsettled instrument as failed`(status: TransactionStatus) {
        val transaction = instrument(status)
        whenever(repository.findByOrderId("100001")).thenReturn(transaction)

        recorder.markFailed("100001")

        assertEquals(TransactionStatus.FAILED, transaction.status)
        verify(repository).save(transaction)
    }

    @ParameterizedTest
    @EnumSource(TransactionStatus::class, names = ["PAID", "CREDITED"])
    fun `never downgrades a settled instrument, so reconciliation cannot settle it twice`(status: TransactionStatus) {
        val transaction = instrument(status)
        whenever(repository.findByOrderId("100001")).thenReturn(transaction)

        recorder.markFailed("100001")

        assertEquals(status, transaction.status)
        verify(repository, never()).save(any())
    }
}
