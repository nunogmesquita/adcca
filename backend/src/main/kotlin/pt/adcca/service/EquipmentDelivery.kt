package pt.adcca.service

import java.time.LocalDate
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.model.DeliverableOrder
import pt.adcca.model.EquipmentOrderStatus
import pt.adcca.model.OrderItem

/**
 * Partial delivery: each order line is ticked when it is handed over, and the order's status follows
 * the ticks. Some lines ticked → [EquipmentOrderStatus.PARTIALLY_DELIVERED], all → COMPLETED, none
 * after unticking → AWAITING. An order with a delivered line can't go back, be cancelled or deleted.
 */
object EquipmentDelivery {

    fun hasDeliveries(order: DeliverableOrder): Boolean = order.items.any { it.delivered }

    /** The lines not handed over yet, or only those at [indexes] when given. */
    fun stillToHandOver(order: DeliverableOrder, indexes: Collection<Int>?): List<OrderItem> {
        if (indexes != null && indexes.any { it !in order.items.indices }) {
            throw BadRequestException(Messages.EQUIPMENT_DELIVERY_LINE_INVALID)
        }
        return order.items.filterIndexed { i, line -> !line.delivered && (indexes == null || i in indexes) }
    }

    /** Ticks or unticks the lines at [indexes] and recomputes the status. */
    fun setDelivered(order: DeliverableOrder, indexes: Collection<Int>, delivered: Boolean, today: LocalDate) {
        if (order.status == EquipmentOrderStatus.CANCELLED) {
            throw BadRequestException(Messages.EQUIPMENT_DELIVERY_CANCELLED)
        }
        if (indexes.isEmpty() || indexes.any { it !in order.items.indices }) {
            throw BadRequestException(Messages.EQUIPMENT_DELIVERY_LINE_INVALID)
        }
        order.items = order.items.mapIndexed { i, line ->
            when {
                i !in indexes || line.delivered == delivered -> line
                delivered -> line.copy(delivered = true, deliveredOn = today)
                else -> line.copy(delivered = false, deliveredOn = null)
            }
        }
        order.status = statusAfterTicks(order)
    }

    /**
     * Applies a status the admin picked by hand. COMPLETED ticks every remaining line; a derived
     * status can't be picked; and an order with a delivered line can't go back or be cancelled.
     */
    fun applyManualStatus(order: DeliverableOrder, status: EquipmentOrderStatus, today: LocalDate) {
        if (status == EquipmentOrderStatus.PARTIALLY_DELIVERED) {
            throw BadRequestException(Messages.EQUIPMENT_DELIVERY_STATUS_DERIVED)
        }
        if (status == EquipmentOrderStatus.COMPLETED) {
            order.items = order.items.map { if (it.delivered) it else it.copy(delivered = true, deliveredOn = today) }
        } else if (hasDeliveries(order)) {
            throw BadRequestException(Messages.EQUIPMENT_DELIVERY_GO_BACK)
        }
        order.status = status
    }

    fun requireNoDeliveries(order: DeliverableOrder) {
        if (hasDeliveries(order)) throw BadRequestException(Messages.EQUIPMENT_DELIVERY_DELETE)
    }

    /**
     * The rebuilt lines of an edited order, with each delivered line's tick and date carried over to
     * the same article (item, size, kit) at the same quantity. A delivered line can't be dropped or
     * changed: only lines still to hand over can.
     */
    fun carryOver(old: List<OrderItem>, rebuilt: List<OrderItem>): List<OrderItem> {
        val unmatched = rebuilt.toMutableList()
        val carried = rebuilt.toMutableList()
        for (line in old.filter { it.delivered }) {
            val match = unmatched.firstOrNull { sameArticle(it, line) && it.quantity == line.quantity }
                ?: throw BadRequestException(Messages.EQUIPMENT_DELIVERY_LINE_LOCKED.format(line.name))
            unmatched.remove(match)
            val at = carried.indexOfFirst { it === match }
            carried[at] = match.copy(delivered = true, deliveredOn = line.deliveredOn)
        }
        return carried
    }

    /** The status that follows an edit of the lines (only once something has been delivered). */
    fun statusAfterTicks(order: DeliverableOrder): EquipmentOrderStatus = when {
        order.items.isNotEmpty() && order.items.all { it.delivered } -> EquipmentOrderStatus.COMPLETED
        order.items.any { it.delivered } -> EquipmentOrderStatus.PARTIALLY_DELIVERED
        order.status == EquipmentOrderStatus.PENDING -> EquipmentOrderStatus.PENDING
        else -> EquipmentOrderStatus.AWAITING
    }

    private fun sameArticle(a: OrderItem, b: OrderItem) =
        a.itemId == b.itemId && a.size == b.size && a.kitGroup == b.kitGroup && a.isKitItem == b.isKitItem
}
