package pt.adcca.service

import java.math.BigDecimal
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.mockito.kotlin.any
import org.mockito.kotlin.eq
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.jdbc.core.JdbcTemplate
import org.springframework.test.context.bean.override.mockito.MockitoBean
import pt.adcca.IntegrationTestBase
import pt.adcca.error.ConflictException
import pt.adcca.error.Messages
import pt.adcca.model.EquipmentOrder
import pt.adcca.model.Invoice
import pt.adcca.model.InvoiceLineItem
import pt.adcca.model.InvoiceStatus
import pt.adcca.model.LineItemType
import pt.adcca.model.Parent
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.EquipmentOrderRepository
import pt.adcca.repository.InvoiceRepository
import pt.adcca.repository.ParentRepository

/** Deleting equipment orders, and what that does to the invoices that bill them. */
class EquipmentOrderDeleteIT : IntegrationTestBase() {

    @Autowired private lateinit var equipmentOrderService: EquipmentOrderService
    @Autowired private lateinit var bulkDeleter: BulkDeleter
    @Autowired private lateinit var orders: EquipmentOrderRepository
    @Autowired private lateinit var parents: ParentRepository
    @Autowired private lateinit var invoices: InvoiceRepository
    @Autowired private lateinit var jdbc: JdbcTemplate

    @MockitoBean
    private lateinit var emailService: EmailService

    private fun parent() = parents.save(
        Parent(name = "Ana", email = "ana-${System.nanoTime()}@test.com", phone = "912000000", relation = ParentRelation.MAE),
    )

    private fun order(parent: Parent) = orders.save(
        EquipmentOrder(parent = parent, recipientName = "Ana", totalAmount = BigDecimal("20.00"), billingMonth = "2026-11"),
    )

    /** An invoice of [month] billing [orders] at 20 € each, plus [extra] € of something else. */
    private fun bill(
        parent: Parent,
        month: String,
        vararg orders: EquipmentOrder,
        status: InvoiceStatus = InvoiceStatus.SENT,
        extra: BigDecimal = BigDecimal.ZERO,
    ): Invoice {
        val total = BigDecimal("20.00").multiply(BigDecimal(orders.size)).add(extra)
        val invoice = Invoice(parent = parent, referenceMonth = month, grossAmount = total, netAmount = total, status = status)
        orders.forEach {
            invoice.lineItems += InvoiceLineItem(
                invoice = invoice,
                equipmentOrder = it,
                description = "Equipamento",
                amount = BigDecimal("20.00"),
                type = LineItemType.EQUIPMENT,
            )
        }
        if (extra.signum() != 0) {
            invoice.lineItems += InvoiceLineItem(
                invoice = invoice,
                description = "Outra",
                amount = extra,
                type = LineItemType.INSURANCE,
            )
        }
        return invoices.save(invoice)
    }

    private fun lineCount(invoiceId: UUID) =
        jdbc.queryForObject("SELECT COUNT(*) FROM invoice_line_items WHERE invoice_id = ?", Int::class.java, invoiceId)

    @Test
    fun `an order never billed is simply deleted`() {
        val order = order(parent())

        equipmentOrderService.deleteOrder(order.id!!)

        assertFalse(orders.existsById(order.id!!))
    }

    @Test
    fun `its charge comes off an unpaid invoice that still bills something else`() {
        val parent = parent()
        val order = order(parent)
        val invoice = bill(parent, "2026-11", order, extra = BigDecimal("30.00"))

        equipmentOrderService.deleteOrder(order.id!!)

        val after = invoices.findById(invoice.id!!).orElseThrow()
        assertEquals(InvoiceStatus.SENT, after.status)
        assertEquals(0, BigDecimal("30.00").compareTo(after.grossAmount))
        assertEquals(1, lineCount(invoice.id!!))
        verify(emailService, never()).sendInvoicesCancelled(any(), any(), any())
    }

    @Test
    fun `an invoice left with nothing to pay is cancelled and the parent told`() {
        val parent = parent()
        val order = order(parent)
        val invoice = bill(parent, "2026-11", order)

        equipmentOrderService.deleteOrder(order.id!!)

        assertEquals(InvoiceStatus.CANCELLED, invoices.findById(invoice.id!!).orElseThrow().status)
        verify(emailService).sendInvoicesCancelled(eq(parent.email), eq("Ana"), any())
    }

    @Test
    fun `an order on a paid invoice has to be cancelled instead`() {
        val parent = parent()
        val order = order(parent)
        bill(parent, "2026-11", order, status = InvoiceStatus.PAID)

        val error = assertThrows(ConflictException::class.java) { equipmentOrderService.deleteOrder(order.id!!) }

        assertEquals(Messages.EQUIPMENT_ORDER_PAID_CANCEL_FIRST, error.message)
        assertTrue(orders.existsById(order.id!!))
    }

    @Test
    fun `a cancelled invoice keeps its line, no longer linked to the order`() {
        val parent = parent()
        val order = order(parent)
        val invoice = bill(parent, "2026-11", order, status = InvoiceStatus.CANCELLED)

        equipmentOrderService.deleteOrder(order.id!!)

        assertEquals(1, lineCount(invoice.id!!))
        assertNull(
            jdbc.queryForObject(
                "SELECT equipment_order_id FROM invoice_line_items WHERE invoice_id = ?",
                UUID::class.java,
                invoice.id,
            ),
        )
    }

    @Test
    fun `a bulk delete tells the parent once and reports the paid order`() {
        val parent = parent()
        val first = order(parent)
        val second = order(parent)
        val paid = order(parent)
        bill(parent, "2026-11", first, second)
        bill(parent, "2026-12", paid, status = InvoiceStatus.PAID)

        val result = bulkDeleter.deleteAll(listOf(first.id!!, second.id!!, paid.id!!), equipmentOrderService::deleteOrder)

        assertEquals(listOf(first.id, second.id), result.deleted)
        assertEquals(listOf(paid.id), result.failed.map { it.id })
        verify(emailService).sendInvoicesCancelled(eq(parent.email), eq("Ana"), any())
    }
}
