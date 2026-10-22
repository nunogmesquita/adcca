package pt.adcca.service

import pt.adcca.model.EquipmentOrder
import pt.adcca.model.EquipmentOrderStatus
import pt.adcca.model.Invoice
import pt.adcca.model.PaymentStatus

/**
 * Keeps an equipment order's payment status in step with the bill that carries it: INVOICED when
 * monthly billing includes it, PAID when that bill is paid, and back to NOT_INVOICED when the bill
 * is cancelled while the order is still valid, so the next monthly run bills it again. Nobody sets
 * it by hand. The orders are managed entities, so the change is saved with the caller's transaction.
 */
object EquipmentOrderBilling {

    fun markInvoiced(orders: List<EquipmentOrder>) {
        orders.forEach { it.paymentStatus = PaymentStatus.INVOICED }
    }

    fun markPaid(invoice: Invoice) {
        ordersOf(invoice).forEach { it.paymentStatus = PaymentStatus.PAID }
    }

    fun release(invoice: Invoice) {
        ordersOf(invoice)
            .filter { it.status != EquipmentOrderStatus.CANCELLED }
            .forEach { it.paymentStatus = PaymentStatus.NOT_INVOICED }
    }

    private fun ordersOf(invoice: Invoice): List<EquipmentOrder> =
        invoice.lineItems.mapNotNull { it.equipmentOrder }
}
