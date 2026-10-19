package pt.adcca.controller

import java.math.BigDecimal
import java.util.concurrent.Callable
import java.util.concurrent.Executors
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotNull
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
import pt.adcca.model.PaymentMethod
import pt.adcca.model.TransactionStatus
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.IfthenpayTransactionRepository
import pt.adcca.repository.InvoiceRepository
import pt.adcca.repository.ParentCreditRepository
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

    @Autowired
    private lateinit var parentCreditRepository: ParentCreditRepository

    private fun invoice(status: InvoiceStatus = InvoiceStatus.SENT): Invoice {
        val parent = parentRepository.save(
            Parent(
                name = "Webhook Parent",
                email = "webhook-${System.nanoTime()}@test.com",
                relation = ParentRelation.MAE,
            ),
        )
        return invoiceRepository.save(
            Invoice(
                parent = parent,
                referenceMonth = "2026-10",
                grossAmount = BigDecimal("50.00"),
                netAmount = BigDecimal("50.00"),
                status = status,
            ),
        )
    }

    private fun instrument(invoice: Invoice, method: PaymentMethod = PaymentMethod.MULTIBANCO): String {
        val orderId = transactionRepository.nextOrderId().toString()
        transactionRepository.save(
            IfthenpayTransaction(invoice = invoice, orderId = orderId, method = method, amount = invoice.netAmount),
        )
        return orderId
    }

    private fun callback(orderId: String, amount: String = "50.00", key: String = "test-apk") =
        mockMvc.get("/api/v1/webhooks/ifthenpay") {
            param("key", key)
            param("orderId", orderId)
            param("amount", amount)
            param("requestId", "req-1")
            param("payment_datetime", "16-10-2026 10:30:00")
            param("payment_method", "MB")
        }

    private fun statusOf(invoice: Invoice) = invoiceRepository.findById(invoice.id!!).get().status

    @Test
    fun `callback marks the invoice PAID and assigns a receipt number`() {
        val invoice = invoice()
        val orderId = instrument(invoice)

        callback(orderId).andExpect {
            status { isOk() }
            content { string("ok") }
        }

        val updated = invoiceRepository.findById(invoice.id!!).get()
        assertEquals(InvoiceStatus.PAID, updated.status)
        assertNotNull(updated.receiptNumber)
        assertEquals(TransactionStatus.PAID, transactionRepository.findByOrderId(orderId)!!.status)
    }

    @Test
    fun `callback with a wrong key is rejected`() {
        val invoice = invoice()
        val orderId = instrument(invoice)

        callback(orderId, key = "wrong-key").andExpect { status { isBadRequest() } }

        assertEquals(InvoiceStatus.SENT, statusOf(invoice))
    }

    @Test
    fun `callback for an unknown order id is rejected`() {
        callback("999999999").andExpect { status { isBadRequest() } }
    }

    @Test
    fun `callback without the required parameters is rejected`() {
        mockMvc.get("/api/v1/webhooks/ifthenpay").andExpect { status { isBadRequest() } }
    }

    @Test
    fun `callback with a different amount is rejected and the instrument is flagged`() {
        val invoice = invoice()
        val orderId = instrument(invoice)

        callback(orderId, amount = "10.00").andExpect { status { isBadRequest() } }

        assertEquals(InvoiceStatus.SENT, statusOf(invoice))
        assertEquals(TransactionStatus.FAILED, transactionRepository.findByOrderId(orderId)!!.status)
    }

    @Test
    fun `a replayed callback is acknowledged without paying twice`() {
        val invoice = invoice()
        val orderId = instrument(invoice)

        callback(orderId).andExpect { status { isOk() } }
        val receipt = invoiceRepository.findById(invoice.id!!).get().receiptNumber
        callback(orderId).andExpect { status { isOk() } }

        assertEquals(receipt, invoiceRepository.findById(invoice.id!!).get().receiptNumber)
        assertEquals(0, parentCreditRepository.findByParentId(invoice.parent.id!!).size)
    }

    @Test
    fun `paying the second instrument of a paid invoice becomes parent credit`() {
        val invoice = invoice()
        val multibanco = instrument(invoice, PaymentMethod.MULTIBANCO)
        val mbway = instrument(invoice, PaymentMethod.MBWAY_LINK)

        callback(multibanco).andExpect { status { isOk() } }
        callback(mbway, amount = "50.00").andExpect { status { isOk() } }

        assertEquals(InvoiceStatus.PAID, statusOf(invoice))
        assertEquals(TransactionStatus.CREDITED, transactionRepository.findByOrderId(mbway)!!.status)
        val credits = parentCreditRepository.findByParentId(invoice.parent.id!!)
        assertEquals(1, credits.size)
        assertEquals(0, BigDecimal("50.00").compareTo(credits.single().remaining))
    }

    @Test
    fun `payment on a cancelled invoice becomes parent credit`() {
        val invoice = invoice(InvoiceStatus.CANCELLED)
        val orderId = instrument(invoice)

        callback(orderId).andExpect { status { isOk() } }

        assertEquals(InvoiceStatus.CANCELLED, statusOf(invoice))
        assertEquals(1, parentCreditRepository.findByParentId(invoice.parent.id!!).size)
    }

    @Test
    fun `a refund notice is acknowledged and changes nothing`() {
        val invoice = invoice()
        val orderId = instrument(invoice)

        callback(orderId, amount = "-50.00").andExpect { status { isOk() } }

        assertEquals(InvoiceStatus.SENT, statusOf(invoice))
        assertEquals(TransactionStatus.PENDING, transactionRepository.findByOrderId(orderId)!!.status)
    }

    @Test
    fun `two simultaneous callbacks for one invoice pay it once and credit the other`() {
        val invoice = invoice()
        val first = instrument(invoice, PaymentMethod.MULTIBANCO)
        val second = instrument(invoice, PaymentMethod.MBWAY_LINK)

        val pool = Executors.newFixedThreadPool(2)
        try {
            pool.invokeAll(
                listOf(first, second).map { id ->
                    Callable { callback(id).andReturn() }
                },
            ).forEach { it.get() }
        } finally {
            pool.shutdown()
        }

        val statuses = listOf(first, second).map { transactionRepository.findByOrderId(it)!!.status }
        assertEquals(listOf(TransactionStatus.CREDITED, TransactionStatus.PAID), statuses.sortedBy { it.name })
        assertEquals(InvoiceStatus.PAID, statusOf(invoice))
        assertEquals(1, parentCreditRepository.findByParentId(invoice.parent.id!!).size)
    }
}
