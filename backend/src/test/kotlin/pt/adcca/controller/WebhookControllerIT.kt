package pt.adcca.controller

import java.math.BigDecimal
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.test.context.TestPropertySource
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.get
import pt.adcca.IntegrationTestBase
import pt.adcca.model.IfthenpayTransaction
import pt.adcca.model.Invoice
import pt.adcca.model.InvoiceStatus
import pt.adcca.model.Parent
import pt.adcca.model.TransactionStatus
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.IfthenpayTransactionRepository
import pt.adcca.repository.InvoiceRepository
import pt.adcca.repository.ParentRepository

@TestPropertySource(properties = ["app.ifthenpay.enabled=true"])
class WebhookControllerIT : IntegrationTestBase() {

    @Autowired
    private lateinit var mockMvc: MockMvc

    @Autowired
    private lateinit var parentRepository: ParentRepository

    @Autowired
    private lateinit var invoiceRepository: InvoiceRepository

    @Autowired
    private lateinit var transactionRepository: IfthenpayTransactionRepository

    private fun setupInvoiceWithTransaction(): Pair<Invoice, String> {
        val parent = parentRepository.save(
            Parent(
                name = "Webhook Parent",
                email = "webhook-${System.nanoTime()}@test.com",
                relation = ParentRelation.MAE,
            ),
        )
        val invoice = invoiceRepository.save(
            Invoice(
                parent = parent,
                referenceMonth = "2026-10",
                grossAmount = BigDecimal("50.00"),
                netAmount = BigDecimal("50.00"),
                status = InvoiceStatus.SENT,
            ),
        )
        val orderId = invoice.id.toString().take(15)
        transactionRepository.save(
            IfthenpayTransaction(
                invoice = invoice,
                orderId = orderId,
                amount = invoice.netAmount,
                status = TransactionStatus.PENDING,
            ),
        )
        return invoice to orderId
    }

    @Test
    fun `webhook marks invoice as PAID`() {
        val (invoice, orderId) = setupInvoiceWithTransaction()

        mockMvc.get("/api/v1/webhooks/ifthenpay") {
            param("val", "50.00")
            param("oid", orderId)
            param("tid", "txn-123")
            param("apk", "test-apk")
        }.andExpect {
            status { isOk() }
            content { string("ok") }
        }

        val updated = invoiceRepository.findById(invoice.id!!).get()
        assertEquals(InvoiceStatus.PAID, updated.status)
    }

    @Test
    fun `webhook rejects invalid anti-phishing key`() {
        val (_, orderId) = setupInvoiceWithTransaction()

        mockMvc.get("/api/v1/webhooks/ifthenpay") {
            param("val", "50.00")
            param("oid", orderId)
            param("tid", "txn-456")
            param("apk", "wrong-key")
        }.andExpect {
            status { isBadRequest() }
        }
    }

    @Test
    fun `webhook rejects unknown orderId`() {
        mockMvc.get("/api/v1/webhooks/ifthenpay") {
            param("val", "50.00")
            param("oid", "unknown-order")
            param("tid", "txn-789")
            param("apk", "test-apk")
        }.andExpect {
            status { isBadRequest() }
        }
    }

    @Test
    fun `webhook rejects amount not matching invoice net amount`() {
        val (invoice, orderId) = setupInvoiceWithTransaction()

        mockMvc.get("/api/v1/webhooks/ifthenpay") {
            param("val", "10.00")
            param("oid", orderId)
            param("tid", "txn-mismatch")
            param("apk", "test-apk")
        }.andExpect {
            status { isBadRequest() }
        }

        // Invoice must remain unpaid on a mismatched amount.
        val updated = invoiceRepository.findById(invoice.id!!).get()
        assertEquals(InvoiceStatus.SENT, updated.status)
        val txn = transactionRepository.findByOrderId(orderId)!!
        assertEquals(TransactionStatus.FAILED, txn.status)
    }

    @Test
    fun `webhook replay does not re-process an already-paid transaction`() {
        val (invoice, orderId) = setupInvoiceWithTransaction()

        val call = {
            mockMvc.get("/api/v1/webhooks/ifthenpay") {
                param("val", "50.00")
                param("oid", orderId)
                param("tid", "txn-123")
                param("apk", "test-apk")
            }.andExpect { status { isOk() } }
        }

        call() // first: pays
        call() // replay: no-op, still OK

        val updated = invoiceRepository.findById(invoice.id!!).get()
        assertEquals(InvoiceStatus.PAID, updated.status)
        val txn = transactionRepository.findByOrderId(orderId)!!
        assertEquals(TransactionStatus.PAID, txn.status)
    }
}
