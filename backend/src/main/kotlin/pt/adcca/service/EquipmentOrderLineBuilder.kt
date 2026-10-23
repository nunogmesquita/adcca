package pt.adcca.service

import java.math.BigDecimal
import java.util.UUID
import org.springframework.stereotype.Component
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.EquipmentItem
import pt.adcca.model.EquipmentKitGroup
import pt.adcca.model.OrderItem
import pt.adcca.model.OrderKit
import pt.adcca.repository.EquipmentItemRepository
import pt.adcca.repository.EquipmentKitGroupRepository

/** Turns what a buyer chose (whole kits and loose items) into the lines, kits and total of an order. */
@Component
class EquipmentOrderLineBuilder(
    private val equipmentItemRepository: EquipmentItemRepository,
    private val kitGroupRepository: EquipmentKitGroupRepository,
) {

    class BuiltLines(val items: List<OrderItem>, val kits: List<OrderKit>, val total: BigDecimal)

    /**
     * The order's lines: each chosen kit contributes every active item it holds (sized as chosen,
     * `kitGroup` set to the kit), and the other items are bought on their own.
     */
    fun build(kits: List<OrderKitRequest>, items: List<OrderItemRequest>): BuiltLines {
        if (kits.isEmpty() && items.isEmpty()) {
            throw BadRequestException(Messages.EQUIPMENT_SELECT_MINIMUM_QUANTITY)
        }
        kits.groupingBy { it.kitName }.eachCount().entries.firstOrNull { it.value > 1 }?.let {
            throw BadRequestException(Messages.EQUIPMENT_KIT_DUPLICATE.format(it.key))
        }
        val groups = if (kits.isEmpty()) {
            emptyMap()
        } else {
            kitGroupRepository.findAllWithItemsByName(kits.map { it.kitName }).associateBy { it.name }
        }

        val orderKits = kits.map { req ->
            val group = groups[req.kitName]
                ?: throw NotFoundException(Messages.EQUIPMENT_KIT_NOT_FOUND.format(req.kitName))
            OrderKit(group.name, req.quantity, group.price)
        }
        val kitLines = kits.flatMap { buildKitLines(it, groups.getValue(it.kitName)) }
        val extraLines = items.map { buildOrderItem(it) }
        return BuiltLines(kitLines + extraLines, orderKits, KitPricing.total(orderKits, extraLines))
    }

    private fun buildKitLines(req: OrderKitRequest, group: EquipmentKitGroup): List<OrderItem> {
        requireQuantityInRange(req.quantity)
        val kitItems = group.items.filter { it.active }.sortedBy { it.sortOrder }
        if (kitItems.isEmpty()) throw BadRequestException(Messages.EQUIPMENT_KIT_EMPTY.format(group.name))
        return kitItems.map { item ->
            val size = req.sizes[item.id.toString()]
            validateSize(item, size)
            OrderItem(
                itemId = item.id.toString(),
                name = item.name,
                quantity = req.quantity,
                price = item.price,
                size = size,
                isKitItem = true,
                kitGroup = group.name,
            )
        }
    }

    private fun buildOrderItem(req: OrderItemRequest): OrderItem {
        val item = equipmentItemRepository.findById(UUID.fromString(req.itemId))
            .orElseThrow { NotFoundException(Messages.EQUIPMENT_ITEM_NOT_FOUND.format(req.itemId)) }
        if (!item.active) {
            throw BadRequestException(Messages.EQUIPMENT_ITEM_INACTIVE.format(item.name))
        }
        requireQuantityInRange(req.quantity)
        validateSize(item, req.size)
        return OrderItem(
            itemId = item.id.toString(),
            name = item.name,
            quantity = req.quantity,
            price = item.price,
            size = req.size,
        )
    }

    private fun validateSize(item: EquipmentItem, size: String?) {
        val availableSizes = item.availableSizes
        if (!availableSizes.isNullOrEmpty()) {
            if (size.isNullOrBlank()) {
                throw BadRequestException(Messages.EQUIPMENT_SIZE_REQUIRED.format(item.name))
            }
            if (size !in availableSizes) {
                throw BadRequestException(Messages.EQUIPMENT_SIZE_INVALID.format(size, item.name))
            }
        }
    }

    private fun requireQuantityInRange(quantity: Int) {
        if (quantity < 1) throw BadRequestException(Messages.EQUIPMENT_QUANTITY_MIN)
        if (quantity > MAX_QUANTITY) throw BadRequestException(Messages.EQUIPMENT_QUANTITY_MAX)
    }

    companion object {
        /** Per kit or item line; enough for a whole team, and a ceiling on runaway orders. */
        const val MAX_QUANTITY = 50
    }
}
