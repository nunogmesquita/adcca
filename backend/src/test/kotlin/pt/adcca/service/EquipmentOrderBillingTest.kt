package pt.adcca.service

import java.math.BigDecimal
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import pt.adcca.model.EquipmentOrder
import pt.adcca.model.EquipmentOrderStatus
import pt.adcca.model.Invoice
import pt.adcca.model.InvoiceLineItem
import pt.adcca.model.LineItemType
import pt.adcca.model.Parent
import pt.adcca.model.PaymentStatus
import pt.adcca.model.enums.ParentRelation

class EquipmentOrderBillingTest {

    private val parent = Parent(name = "Maria", email = "m@test.com", relation = ParentRelation.MAE)

    private fun order(status: EquipmentOrderStatus = EquipmentOrderStatus.PENDING, payment: PaymentStatus) =
        EquipmentOrder(totalAmount = BigDecimal("20.00"), billingMonth = "2026-11", status = status, paymentStatus = payment)

    private fun invoiceWith(vararg orders: EquipmentOrder): Invoice {
        val invoice = Invoice(parent = parent, referenceMonth = "2026-11", grossAmount = BigDecimal.ZERO, netAmount = BigDecimal.ZERO)
        orders.forEach {
            invoice.lineItems.add(
                InvoiceLineItem(invoice = invoice, equipmentOrder = it, description = "Equipamento", amount = it.totalAmount, type = LineItemType.EQUIPMENT),
            )
        }
        return invoice
    }

    @Test
    fun `billing an order marks it invoiced`() {
        val order = order(payment = PaymentStatus.NOT_INVOICED)

        EquipmentOrderBilling.markInvoiced(listOf(order))

        assertEquals(PaymentStatus.INVOICED, order.paymentStatus)
    }

    @Test
    fun `paying the bill marks its orders paid`() {
        val order = order(payment = PaymentStatus.INVOICED)

        EquipmentOrderBilling.markPaid(invoiceWith(order))

        assertEquals(PaymentStatus.PAID, order.paymentStatus)
    }

    @Test
    fun `cancelling the bill puts a valid order back to not invoiced`() {
        val order = order(payment = PaymentStatus.INVOICED)

        EquipmentOrderBilling.release(invoiceWith(order))

        assertEquals(PaymentStatus.NOT_INVOICED, order.paymentStatus)
    }

    @Test
    fun `cancelling the bill leaves a cancelled order alone`() {
        val order = order(EquipmentOrderStatus.CANCELLED, PaymentStatus.INVOICED)

        EquipmentOrderBilling.release(invoiceWith(order))

        assertEquals(PaymentStatus.INVOICED, order.paymentStatus)
    }
}
