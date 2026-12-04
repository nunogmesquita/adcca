package pt.adcca.controller

import com.fasterxml.jackson.databind.ObjectMapper
import java.math.BigDecimal
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import pt.adcca.IntegrationTestBase
import pt.adcca.model.IfthenpayTransaction
import pt.adcca.model.Invoice
import pt.adcca.model.InvoiceLineItem
import pt.adcca.model.InvoiceStatus
import pt.adcca.model.LineItemType
import pt.adcca.model.Parent
import pt.adcca.model.PaymentMethod
import pt.adcca.model.TransactionStatus
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.IfthenpayTransactionRepository
import pt.adcca.repository.InvoiceRepository
import pt.adcca.repository.ParentRepository

class InvoiceControllerIT : IntegrationTestBase() {

    @Autowired
    private lateinit var mockMvc: MockMvc
    @Autowired
    private lateinit var objectMapper: ObjectMapper
    @Autowired
    private lateinit var parentRepository: ParentRepository
    @Autowired
    private lateinit var invoiceRepository: InvoiceRepository
    @Autowired
    private lateinit var transactionRepository: IfthenpayTransactionRepository
    @Autowired
    private lateinit var jdbcTemplate: org.springframework.jdbc.core.JdbcTemplate

    private fun createInvoice(): Invoice {
        val parent = parentRepository.save(
            Parent(name = "Inv Parent", email = "inv-${System.nanoTime()}@t.com", relation = ParentRelation.MAE),
        )
        val invoice = Invoice(
            parent = parent, referenceMonth = "2026-10",
            grossAmount = BigDecimal("50.00"), creditApplied = BigDecimal("5.00"),
            netAmount = BigDecimal("45.00"), status = InvoiceStatus.SENT,
        )
        invoice.lineItems.add(InvoiceLineItem(
            invoice = invoice, description = "Futsal (Tomás)", amount = BigDecimal("50.00"),
            type = LineItemType.MONTHLY_FEE,
        ))
        return invoiceRepository.save(invoice)
    }

    @Test
    fun `GET list returns invoices`() {
        createInvoice()
        mockMvc.get("/api/v1/admin/invoices")
            .andExpect {
                status { isOk() }
                jsonPath("$.length()") { value(org.hamcrest.Matchers.greaterThanOrEqualTo(1)) }
            }
    }

    @Test
    fun `GET detail returns invoice with line items`() {
        val invoice = createInvoice()
        mockMvc.get("/api/v1/admin/invoices/${invoice.id}")
            .andExpect {
                status { isOk() }
                jsonPath("$.id") { value(invoice.id.toString()) }
                jsonPath("$.lineItems.length()") { value(1) }
                jsonPath("$.netAmount") { value(45.00) }
            }
    }

    @Test
    fun `GET detail lists the payment instruments, newest first`() {
        val invoice = createInvoice().apply {
            dueDate = java.time.LocalDate.of(2026, 11, 16)
            paymentNoteNumber = "2026/7"
        }.let { invoiceRepository.save(it) }
        transactionRepository.save(
            IfthenpayTransaction(
                invoice = invoice, orderId = transactionRepository.nextOrderId().toString(),
                method = PaymentMethod.MULTIBANCO, amount = invoice.netAmount,
                entity = "12537", reference = "598026190", status = TransactionStatus.PAID,
            ),
        )

        mockMvc.get("/api/v1/admin/invoices/${invoice.id}")
            .andExpect {
                status { isOk() }
                jsonPath("$.dueDate") { value("2026-11-16") }
                jsonPath("$.paymentNoteNumber") { value("2026/7") }
                jsonPath("$.payments.length()") { value(1) }
                jsonPath("$.payments[0].method") { value("MULTIBANCO") }
                jsonPath("$.payments[0].status") { value("PAID") }
                jsonPath("$.payments[0].reference") { value("598026190") }
            }
    }

    @Test
    fun `POST mark-paid records a payment made by hand and retires the pending references`() {
        val invoice = createInvoice()
        val pending = transactionRepository.save(
            IfthenpayTransaction(
                invoice = invoice, orderId = transactionRepository.nextOrderId().toString(),
                method = PaymentMethod.MULTIBANCO, amount = invoice.netAmount,
            ),
        )

        mockMvc.post("/api/v1/admin/invoices/${invoice.id}/mark-paid")
            .andExpect {
                status { isOk() }
                jsonPath("$.status") { value("PAID") }
                jsonPath("$.paidAt") { exists() }
            }

        val saved = invoiceRepository.findById(invoice.id!!).orElseThrow()
        assertEquals(InvoiceStatus.PAID, saved.status)
        assertEquals(true, saved.receiptNumber != null)
        assertEquals(TransactionStatus.SUPERSEDED, transactionRepository.findById(pending.id!!).orElseThrow().status)

        // Once paid it cannot be paid again.
        mockMvc.post("/api/v1/admin/invoices/${invoice.id}/mark-paid")
            .andExpect { status { isBadRequest() } }
    }

    @Test
    fun `GET filter by parentId`() {
        val invoice = createInvoice()
        mockMvc.get("/api/v1/admin/invoices?parentId=${invoice.parent.id}")
            .andExpect {
                status { isOk() }
                jsonPath("$[0].parentId") { value(invoice.parent.id.toString()) }
            }
    }

    @Test
    fun `POST resend returns 204`() {
        val invoice = createInvoice()
        mockMvc.post("/api/v1/admin/invoices/${invoice.id}/resend")
            .andExpect { status { isNoContent() } }
    }

    @Test
    fun `GET dashboard returns financial data`() {
        createInvoice()
        mockMvc.get("/api/v1/admin/dashboard/financial")
            .andExpect {
                status { isOk() }
                jsonPath("$.paymentRate") { exists() }
                jsonPath("$.outstandingDebt") { exists() }
                jsonPath("$.revenuePerMonth") { isArray() }
                jsonPath("$.revenuePerSport") { isArray() }
                jsonPath("$.topDebtors") { isArray() }
            }
    }

    @Test
    fun `POST remind saves what the reminder prepared`() {
        val invoice = createInvoice()

        mockMvc.post("/api/v1/admin/invoices/${invoice.id}/remind")
            .andExpect {
                status { isOk() }
                jsonPath("$.failed") { value(0) }
            }

        // The reminder numbers the payment note; a read-only request transaction used to drop it.
        assertEquals(true, invoiceRepository.findById(invoice.id!!).orElseThrow().paymentNoteNumber != null)
    }

    @Test
    fun `POST remind all saves what the reminders prepared`() {
        val invoice = createInvoice()

        mockMvc.post("/api/v1/admin/invoices/remind")
            .andExpect {
                status { isOk() }
                jsonPath("$.failed") { value(0) }
            }

        assertEquals(true, invoiceRepository.findById(invoice.id!!).orElseThrow().paymentNoteNumber != null)
    }

    @Test
    fun `POST run-batch sends a club catch-up invoice whose delivery failed`() {
        // A catch-up invoice made two hours ago and never sent: off-cycle, still DRAFT.
        val unsent = createInvoice().apply {
            offCycle = true
            status = InvoiceStatus.DRAFT
        }.let { invoiceRepository.save(it) }
        jdbcTemplate.update("UPDATE invoices SET created_at = now() - interval '2 hours' WHERE id = ?", unsent.id)
        // One just made is left alone: its own delivery may still be running.
        val fresh = createInvoice().apply {
            offCycle = true
            status = InvoiceStatus.DRAFT
        }.let { invoiceRepository.save(it) }

        mockMvc.post("/api/v1/admin/invoices/run-batch").andExpect { status { isOk() } }

        assertEquals(InvoiceStatus.SENT, invoiceRepository.findById(unsent.id!!).orElseThrow().status)
        assertEquals(InvoiceStatus.DRAFT, invoiceRepository.findById(fresh.id!!).orElseThrow().status)
    }

    @Test
    fun `POST cancel persists the cancellation`() {
        val invoice = createInvoice()

        mockMvc.post("/api/v1/admin/invoices/${invoice.id}/cancel")
            .andExpect { status { isOk() } }

        assertEquals(InvoiceStatus.CANCELLED, invoiceRepository.findById(invoice.id!!).orElseThrow().status)
    }
}
