package pt.adcca.service

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.mockito.InjectMocks
import org.mockito.Mock
import org.mockito.junit.jupiter.MockitoExtension
import org.mockito.kotlin.any
import org.mockito.kotlin.eq
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import pt.adcca.config.IfthenpayProperties
import pt.adcca.error.BadRequestException
import pt.adcca.model.IfthenpayTransaction
import pt.adcca.model.Invoice
import pt.adcca.model.InvoiceStatus
import pt.adcca.model.Parent
import pt.adcca.model.TransactionStatus
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.IfthenpayTransactionRepository
import org.springframework.web.client.RestClient
import java.math.BigDecimal
import java.time.Instant
import java.util.UUID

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
    fun `validateWebhook throws when anti-phishing key invalid`() {
        whenever(properties.antiPhishingKey).thenReturn("correct-key")

        assertThrows(BadRequestException::class.java) {
            service.validateWebhook("50.00", "order-123", "txn-456", "wrong-key")
        }
    }

    @Test
    fun `validateWebhook throws when transaction not found`() {
        whenever(properties.antiPhishingKey).thenReturn("correct-key")
        whenever(transactionRepository.findByOrderId("unknown-order")).thenReturn(null)

        assertThrows(BadRequestException::class.java) {
            service.validateWebhook("50.00", "unknown-order", "txn-456", "correct-key")
        }
    }

    @Test
    fun `validateWebhook updates transaction to PAID`() {
        val invoice = createInvoice()
        val transaction = IfthenpayTransaction(
            invoice = invoice,
            orderId = "order-123",
            status = TransactionStatus.PENDING,
        )
        transaction.id = UUID.randomUUID()

        whenever(properties.antiPhishingKey).thenReturn("correct-key")
        whenever(transactionRepository.findByOrderId("order-123")).thenReturn(transaction)
        whenever(transactionRepository.save(any<IfthenpayTransaction>())).thenAnswer { it.arguments[0] }

        val result = service.validateWebhook("50.00", "order-123", "txn-456", "correct-key")

        assertEquals(TransactionStatus.PAID, result.status)
        assertEquals("txn-456", result.transactionId)
        verify(transactionRepository).save(transaction)
    }
}
