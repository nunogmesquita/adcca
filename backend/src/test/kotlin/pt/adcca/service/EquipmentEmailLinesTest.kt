package pt.adcca.service

import java.math.BigDecimal
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import pt.adcca.model.EquipmentOrder
import pt.adcca.model.OrderItem
import pt.adcca.model.OrderKit

class EquipmentEmailLinesTest {

    private fun item(name: String, qty: Int = 1, size: String? = null, group: String? = null) =
        OrderItem(itemId = name, name = name, quantity = qty, price = BigDecimal.TEN, size = size, isKitItem = group != null, kitGroup = group)

    @Test
    fun `kit articles are listed under their kit and the rest as extras`() {
        val order = EquipmentOrder(
            items = listOf(item("Camisola", size = "8", group = "Futsal"), item("Calções", size = "8", group = "Futsal"), item("Mochila", 2)),
            kits = listOf(OrderKit("Futsal", 1, BigDecimal("30.00"))),
            totalAmount = BigDecimal("50.00"),
            billingMonth = "2026-11",
        )

        val lines = EquipmentEmailLines.of(order)

        assertEquals(listOf("Kit Futsal"), lines.kits.map { it.title })
        assertEquals(listOf("Camisola", "Calções"), lines.kits.single().items.map { it.name })
        assertEquals(listOf(EquipmentEmailLine("Mochila", null, 2)), lines.extras)
    }

    @Test
    fun `several kits show their count and zero-quantity items are left out`() {
        val order = EquipmentOrder(
            items = listOf(item("Camisola", 2, "8", "Futsal"), item("Bola", 0)),
            kits = listOf(OrderKit("Futsal", 2, BigDecimal("30.00"))),
            totalAmount = BigDecimal("60.00"),
            billingMonth = "2026-11",
        )

        val lines = EquipmentEmailLines.of(order)

        assertEquals("Kit Futsal × 2", lines.kits.single().title)
        assertEquals(emptyList<EquipmentEmailLine>(), lines.extras)
    }

    @Test
    fun `an incomplete kit is listed as plain articles`() {
        val order = EquipmentOrder(
            items = listOf(item("Camisola", 1, "8", "Futsal")),
            totalAmount = BigDecimal("25.00"),
            billingMonth = "2026-11",
        )

        val lines = EquipmentEmailLines.of(order)

        assertEquals(emptyList<EquipmentEmailKit>(), lines.kits)
        assertEquals(listOf("Camisola"), lines.extras.map { it.name })
    }
}
