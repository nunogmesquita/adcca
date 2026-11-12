package pt.adcca.model

import java.math.BigDecimal
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class EquipmentKitGroupTest {

    private fun item(price: String, active: Boolean = true) =
        EquipmentItem(name = "Item", category = "Kit", price = BigDecimal(price), sortOrder = 1, active = active)
            .also { it.id = UUID.randomUUID() }

    @Test
    fun `an item counts once unless the kit holds more of it`() {
        val shirt = item("25.00")
        val sweat = item("30.00")
        val kit = EquipmentKitGroup("Futsal", BigDecimal("60.00"), mutableSetOf(shirt, sweat), mutableMapOf(shirt.id!! to 2))

        assertEquals(2, kit.quantityOf(shirt))
        assertEquals(1, kit.quantityOf(sweat))
    }

    @Test
    fun `the items total multiplies each active item by its count`() {
        val shirt = item("25.00")
        val sweat = item("30.00")
        val retired = item("99.00", active = false)
        val kit = EquipmentKitGroup(
            "Futsal",
            BigDecimal("60.00"),
            mutableSetOf(shirt, sweat, retired),
            mutableMapOf(shirt.id!! to 2, retired.id!! to 5),
        )

        assertEquals(0, BigDecimal("80.00").compareTo(kit.activeItemsTotal()))
    }
}
