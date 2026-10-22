package pt.adcca.service

import java.math.BigDecimal
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import pt.adcca.model.OrderItem

class KitPricingTest {

    private val groupItemIds = mapOf("Futsal" to setOf("shirt", "shorts"), "Ginástica" to setOf("leotard"))
    private val groupPrices = mapOf("Futsal" to BigDecimal("30.00"), "Ginástica" to BigDecimal("18.00"))

    private fun line(id: String, price: String, quantity: Int = 1, group: String? = null) =
        OrderItem(itemId = id, name = id, quantity = quantity, price = BigDecimal(price), isKitItem = group != null, kitGroup = group)

    private fun total(vararg items: OrderItem) = KitPricing.price(items.toList(), groupItemIds, groupPrices)

    @Test
    fun `items outside a kit are charged one by one`() {
        val result = total(line("bag", "20.00", 2))

        assertEquals(0, BigDecimal("40.00").compareTo(result.total))
        assertEquals(emptyList<Any>(), result.kits)
    }

    @Test
    fun `a complete kit is charged at the group price`() {
        val result = total(line("shirt", "25.00", group = "Futsal"), line("shorts", "15.00", group = "Futsal"))

        assertEquals(0, BigDecimal("30.00").compareTo(result.total))
        assertEquals(1, result.kits.single().quantity)
    }

    @Test
    fun `an incomplete kit is charged item by item`() {
        val result = total(line("shirt", "25.00", group = "Futsal"))

        assertEquals(0, BigDecimal("25.00").compareTo(result.total))
        assertEquals(emptyList<Any>(), result.kits)
    }

    @Test
    fun `two kits are charged twice and a surplus item alone`() {
        val result = total(
            line("shirt", "25.00", 3, "Futsal"),
            line("shorts", "15.00", 2, "Futsal"),
        )

        // 2 kits x 30 + 1 spare shirt 25
        assertEquals(0, BigDecimal("85.00").compareTo(result.total))
        assertEquals(2, result.kits.single().quantity)
    }

    @Test
    fun `a kit of another sport is priced on its own`() {
        val result = total(
            line("shirt", "25.00", group = "Futsal"),
            line("shorts", "15.00", group = "Futsal"),
            line("leotard", "20.00", group = "Ginástica"),
        )

        assertEquals(0, BigDecimal("48.00").compareTo(result.total))
        assertEquals(listOf("Futsal", "Ginástica"), result.kits.map { it.group })
    }

    @Test
    fun `a group without a price is never a kit`() {
        val result = KitPricing.price(
            listOf(line("leotard", "20.00", group = "Ginástica")),
            groupItemIds,
            emptyMap(),
        )

        assertEquals(0, BigDecimal("20.00").compareTo(result.total))
    }
}
