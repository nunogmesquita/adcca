package pt.adcca.service

import java.math.BigDecimal
import java.time.Instant
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.mockito.InjectMocks
import org.mockito.Mock
import org.mockito.junit.jupiter.MockitoExtension
import org.mockito.kotlin.any
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import org.springframework.web.client.RestClient
import pt.adcca.config.IfthenpayProperties
import pt.adcca.error.BadRequestException
import pt.adcca.model.IfthenpayTransaction
import pt.adcca.model.Invoice
import pt.adcca.model.InvoiceStatus
import pt.adcca.model.Parent
import pt.adcca.model.TransactionStatus
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.IfthenpayTransactionRepository

@ExtendWith(MockitoExtension::class)
class IfthenpayServiceTest {

    @InjectMocks
    private lateinit var service: IfthenpayService

    @Mock
    private lateinit var properties: IfthenpayProperties

    @Mock
    private lateinit var transactionRepository: IfthenpayTransactionRepository

    @Mock
    private lateinit var restClient: RestClient

    @Mock
    private lateinit var failureRecorder: IfthenpayFailureRecorder

    @Mock
    private lateinit var receiptNumberService: ReceiptNumberService

    @Mock
    private lateinit var emailService: EmailService

    private fun createInvoice(): Invoice {
        val parent = Parent(name = "Maria", email = "m@t.com", relation = ParentRelation.MAE)
        parent.id = UUID.randomUUID()
        parent.createdAt = Instant.now()
        parent.updatedAt = Instant.now()
        val invoice = Invoice(
            parent = parent,
            referenceMonth = "2026-10",
            grossAmount = BigDecimal("50.00"),
            netAmount = BigDecimal("45.00"),
            status = InvoiceStatus.DRAFT,
        )
        invoice.id = UUID.randomUUID()
        invoice.createdAt = Instant.now()
        invoice.updatedAt = Instant.now()
        return invoice
    }

    @Test
    fun `createPayByLink returns null when disabled`() {
        whenever(properties.enabled).thenReturn(false)
        val invoice = createInvoice()

        val result = service.createPayByLink(invoice)

        assertNull(result)
    }

    @Test
    fun `processWebhook rejects callbacks while the integration is disabled`() {
        whenever(properties.enabled).thenReturn(false)

        assertThrows(BadRequestException::class.java) {
            service.processWebhook("45.00", "order-123", "txn-456", "any-key")
        }
        verify(transactionRepository, never()).findByOrderId(any())
    }

    @Test
    fun `processWebhook throws when anti-phishing key invalid`() {
        whenever(properties.enabled).thenReturn(true)
        whenever(properties.antiPhishingKey).thenReturn("correct-key")

        assertThrows(BadRequestException::class.java) {
            service.processWebhook("45.00", "order-123", "txn-456", "wrong-key")
        }
    }

    @Test
    fun `processWebhook throws when transaction not found`() {
        whenever(properties.enabled).thenReturn(true)
        whenever(properties.antiPhishingKey).thenReturn("correct-key")
        whenever(transactionRepository.findByOrderId("unknown-order")).thenReturn(null)

        assertThrows(BadRequestException::class.java) {
            service.processWebhook("45.00", "unknown-order", "txn-456", "correct-key")
        }
    }

    @Test
    fun `processWebhook marks transaction and invoice PAID on matching amount`() {
        whenever(properties.enabled).thenReturn(true)
        val invoice = createInvoice()
        val transaction = pendingTransaction(invoice)

        whenever(properties.antiPhishingKey).thenReturn("correct-key")
        whenever(transactionRepository.findByOrderId("order-123")).thenReturn(transaction)
        whenever(transactionRepository.save(any<IfthenpayTransaction>())).thenAnswer { it.arguments[0] }

        // invoice netAmount == 45.00
        val result = service.processWebhook("45.00", "order-123", "txn-456", "correct-key")

        assertTrue(result.newlyPaid)
        assertEquals(InvoiceStatus.PAID, result.invoice.status)
        assertEquals(TransactionStatus.PAID, transaction.status)
        assertEquals("txn-456", transaction.transactionId)
        verify(transactionRepository).save(transaction)
        // The receipt number is allocated inside the same PAID transition.
        verify(receiptNumberService).assign(invoice)
    }

    @Test
    fun `processWebhook rejects amount that does not match invoice net amount`() {
        whenever(properties.enabled).thenReturn(true)
        val invoice = createInvoice()
        val transaction = pendingTransaction(invoice)

        whenever(properties.antiPhishingKey).thenReturn("correct-key")
        whenever(transactionRepository.findByOrderId("order-123")).thenReturn(transaction)

        // invoice netAmount is 45.00 — a 50.00 callback must be rejected
        assertThrows(BadRequestException::class.java) {
            service.processWebhook("50.00", "order-123", "txn-456", "correct-key")
        }
        // Invoice untouched; failure recorded via the separate-transaction recorder.
        assertEquals(InvoiceStatus.DRAFT, invoice.status)
        verify(failureRecorder).markFailed("order-123")
    }

    @Test
    fun `processWebhook rejects unparseable amount`() {
        whenever(properties.enabled).thenReturn(true)
        val invoice = createInvoice()
        val transaction = pendingTransaction(invoice)

        whenever(properties.antiPhishingKey).thenReturn("correct-key")
        whenever(transactionRepository.findByOrderId("order-123")).thenReturn(transaction)

        assertThrows(BadRequestException::class.java) {
            service.processWebhook("not-a-number", "order-123", "txn-456", "correct-key")
        }
    }

    @Test
    fun `processWebhook is idempotent on replay of already-PAID transaction`() {
        whenever(properties.enabled).thenReturn(true)
        val invoice = createInvoice()
        invoice.status = InvoiceStatus.PAID
        val transaction = pendingTransaction(invoice)
        transaction.status = TransactionStatus.PAID

        whenever(properties.antiPhishingKey).thenReturn("correct-key")
        whenever(transactionRepository.findByOrderId("order-123")).thenReturn(transaction)

        val result = service.processWebhook("45.00", "order-123", "txn-456", "correct-key")

        assertFalse(result.newlyPaid)
        // No re-save of the transaction on replay.
        verify(transactionRepository, never()).save(any<IfthenpayTransaction>())
    }

    @Test
    fun `processWebhook on a CANCELLED invoice acks without marking paid and flags for follow-up`() {
        whenever(properties.enabled).thenReturn(true)
        val invoice = createInvoice()
        invoice.status = InvoiceStatus.CANCELLED
        val transaction = pendingTransaction(invoice)

        whenever(properties.antiPhishingKey).thenReturn("correct-key")
        whenever(transactionRepository.findByOrderId("order-123")).thenReturn(transaction)
        whenever(transactionRepository.save(any<IfthenpayTransaction>())).thenAnswer { it.arguments[0] }

        val result = service.processWebhook("45.00", "order-123", "txn-456", "correct-key")

        assertFalse(result.newlyPaid)
        assertEquals(InvoiceStatus.CANCELLED, result.invoice.status)
        assertEquals(TransactionStatus.PAID_ON_CANCELLED, transaction.status)
        // Must not allocate a receipt number for a payment on a cancelled invoice.
        verify(receiptNumberService, never()).assign(any())
        verify(emailService).sendInvoiceCancelled(invoice, invoice.parent)
    }

    @Test
    fun `processWebhook replay on an already flagged cancelled payment is a silent no-op`() {
        whenever(properties.enabled).thenReturn(true)
        val invoice = createInvoice()
        invoice.status = InvoiceStatus.CANCELLED
        val transaction = pendingTransaction(invoice)
        transaction.status = TransactionStatus.PAID_ON_CANCELLED

        whenever(properties.antiPhishingKey).thenReturn("correct-key")
        whenever(transactionRepository.findByOrderId("order-123")).thenReturn(transaction)

        val result = service.processWebhook("45.00", "order-123", "txn-456", "correct-key")

        assertFalse(result.newlyPaid)
        verify(transactionRepository, never()).save(any<IfthenpayTransaction>())
        verify(emailService, never()).sendInvoiceCancelled(any(), any())
    }

    private fun pendingTransaction(invoice: Invoice): IfthenpayTransaction {
        val transaction = IfthenpayTransaction(
            invoice = invoice,
            orderId = "order-123",
            amount = invoice.netAmount,
            status = TransactionStatus.PENDING,
        )
        transaction.id = UUID.randomUUID()
        return transaction
    }
}
