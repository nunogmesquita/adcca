package pt.adcca.service

import java.math.BigDecimal
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import pt.adcca.model.OrderItem
import pt.adcca.model.OrderKit

class KitPricingTest {

    private fun extra(id: String, price: String, quantity: Int = 1) =
        OrderItem(itemId = id, name = id, quantity = quantity, price = BigDecimal(price))

    @Test
    fun `items bought on their own are charged one by one`() {
        val total = KitPricing.total(emptyList(), listOf(extra("bag", "20.00", 2)))

        assertEquals(0, BigDecimal("40.00").compareTo(total))
    }

    @Test
    fun `a kit is charged at its price however much its items cost`() {
        val total = KitPricing.total(listOf(OrderKit("Futsal", 1, BigDecimal("30.00"))), emptyList())

        assertEquals(0, BigDecimal("30.00").compareTo(total))
    }

    @Test
    fun `several of a kit are charged each`() {
        val total = KitPricing.total(listOf(OrderKit("Futsal", 2, BigDecimal("30.00"))), emptyList())

        assertEquals(0, BigDecimal("60.00").compareTo(total))
    }

    @Test
    fun `kits and extras add up`() {
        val total = KitPricing.total(
            listOf(OrderKit("Futsal", 1, BigDecimal("30.00")), OrderKit("Voleibol", 1, BigDecimal("28.00"))),
            listOf(extra("bag", "20.00")),
        )

        assertEquals(0, BigDecimal("78.00").compareTo(total))
    }
}
