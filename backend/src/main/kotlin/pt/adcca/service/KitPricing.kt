package pt.adcca.service

import java.math.BigDecimal
import pt.adcca.model.OrderItem
import pt.adcca.model.OrderKit

/**
 * Prices an equipment order from what the buyer chose: each kit is charged at its own price however
 * many of its items other kits share, and the items bought on their own are charged one by one.
 */
object KitPricing {

    fun total(kits: List<OrderKit>, extras: List<OrderItem>): BigDecimal {
        val kitsTotal = kits.sumOf { it.price.multiply(BigDecimal(it.quantity)) }
        val extrasTotal = extras.sumOf { it.price.multiply(BigDecimal(it.quantity)) }
        return kitsTotal.add(extrasTotal)
    }
}
