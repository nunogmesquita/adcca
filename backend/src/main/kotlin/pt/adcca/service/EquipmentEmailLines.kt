package pt.adcca.service

import pt.adcca.model.EquipmentOrder
import pt.adcca.model.OrderItem

/** One ordered article as an email shows it: name, size (if any) and quantity. */
data class EquipmentEmailLine(val name: String, val size: String?, val quantity: Int)

/** A complete kit with its articles, listed together under the kit's title. */
data class EquipmentEmailKit(val title: String, val items: List<EquipmentEmailLine>)

/** What an equipment email lists: the order's kits, each with its articles, then the other articles. */
data class EquipmentEmailLines(val kits: List<EquipmentEmailKit>, val extras: List<EquipmentEmailLine>) {

    companion object {
        fun of(order: EquipmentOrder): EquipmentEmailLines {
            val ordered = order.items.filter { it.quantity > 0 }
            val kitGroups = order.kits.map { it.group }.toSet()
            val kits = order.kits.map { kit ->
                val title = if (kit.quantity > 1) "Kit ${kit.group} × ${kit.quantity}" else "Kit ${kit.group}"
                EquipmentEmailKit(title, ordered.filter { it.kitGroup == kit.group }.map(::lineOf))
            }
            return EquipmentEmailLines(kits, ordered.filter { it.kitGroup !in kitGroups }.map(::lineOf))
        }

        private fun lineOf(item: OrderItem) = EquipmentEmailLine(item.name, item.size, item.quantity)
    }
}
