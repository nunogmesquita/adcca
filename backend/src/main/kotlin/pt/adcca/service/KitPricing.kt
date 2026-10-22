package pt.adcca.service

import java.math.BigDecimal
import pt.adcca.model.OrderItem
import pt.adcca.model.OrderKit
import pt.adcca.repository.EquipmentItemRepository
import pt.adcca.repository.EquipmentKitGroupRepository

/**
 * Prices an equipment order. When every item of a kit group is ordered the kit is charged at the
 * group's price instead of the sum of its items; with several of each item the number of kits is
 * the smallest quantity, and any surplus items are charged one by one.
 */
object KitPricing {

    data class Result(val kits: List<OrderKit>, val total: BigDecimal)

    /** Prices [items] against the current kit groups and their active items. */
    fun priceOrder(
        items: List<OrderItem>,
        itemRepository: EquipmentItemRepository,
        kitGroupRepository: EquipmentKitGroupRepository,
    ): Result {
        val groups = items.mapNotNull { it.kitGroup }.distinct()
        val groupItemIds = groups.associateWith { group ->
            itemRepository.findByKitGroup(group).filter { it.active }.map { it.id.toString() }.toSet()
        }
        val groupPrices = kitGroupRepository.findAllById(groups).associate { it.name to it.price }
        return price(items, groupItemIds, groupPrices)
    }

    /**
     * @param groupItemIds the ids of the items that make up each kit group
     * @param groupPrices the price of each kit group; a group without one is never a kit
     */
    fun price(
        items: List<OrderItem>,
        groupItemIds: Map<String, Set<String>>,
        groupPrices: Map<String, BigDecimal>,
    ): Result {
        val quantityById = items.groupBy { it.itemId }.mapValues { (_, lines) -> lines.sumOf { it.quantity } }
        val kits = items.mapNotNull { it.kitGroup }.distinct().mapNotNull { group ->
            val ids = groupItemIds[group].orEmpty()
            val price = groupPrices[group]
            val quantity = ids.minOfOrNull { quantityById[it] ?: 0 } ?: 0
            if (price == null || ids.isEmpty() || quantity < 1) null else OrderKit(group, quantity, price)
        }

        val kitCountByItem = kits.flatMap { kit -> groupItemIds.getValue(kit.group).map { it to kit.quantity } }.toMap()
        val itemsTotal = items.sumOf { item ->
            val chargedAlone = item.quantity - (kitCountByItem[item.itemId] ?: 0)
            item.price.multiply(BigDecimal(chargedAlone.coerceAtLeast(0)))
        }
        val kitsTotal = kits.sumOf { it.price.multiply(BigDecimal(it.quantity)) }
        return Result(kits, itemsTotal.add(kitsTotal))
    }
}
