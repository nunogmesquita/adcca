package pt.adcca.service

import java.math.BigDecimal
import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.jdbc.core.JdbcTemplate
import pt.adcca.IntegrationTestBase
import pt.adcca.error.ConflictException
import pt.adcca.model.Activity
import pt.adcca.model.EquipmentItem
import pt.adcca.model.EquipmentOrder
import pt.adcca.model.OrderItem
import pt.adcca.model.OrderKit
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.EquipmentItemRepository
import pt.adcca.repository.EquipmentKitGroupRepository
import pt.adcca.repository.EquipmentOrderRepository

/** Renaming a kit, whose name is the key of the kit, its items, its activities and past orders. */
class KitRenameIT : IntegrationTestBase() {

    @Autowired private lateinit var equipmentService: EquipmentService
    @Autowired private lateinit var kits: EquipmentKitGroupRepository
    @Autowired private lateinit var items: EquipmentItemRepository
    @Autowired private lateinit var activities: ActivityRepository
    @Autowired private lateinit var orders: EquipmentOrderRepository
    @Autowired private lateinit var jdbc: JdbcTemplate

    // Kit groups survive the per-test truncate, so the kits made here are removed by hand.
    @AfterEach
    fun removeKits() {
        jdbc.update("DELETE FROM equipment_kit_groups WHERE name LIKE 'Rename %'")
    }

    @Test
    fun `renaming a kit carries its items, its activities and past orders along`() {
        val shirt = items.saveAndFlush(EquipmentItem(name = "Camisola", category = "Kit", price = BigDecimal("20.00")))
        equipmentService.createKitGroup("Rename Old", BigDecimal("30.00"), listOf(shirt.id!!))
        jdbc.update("INSERT INTO equipment_kit_groups (name, price) VALUES ('Rename Other', 10)")
        val activity = activities.saveAndFlush(
            Activity(
                sport = "Futsal",
                level = "PETIZES",
                season = "2026/2027",
                price = BigDecimal("27.00"),
                location = "Pavilhão",
                program = "ADCCA",
            ),
        )
        jdbc.update("UPDATE activities SET kit_name = 'Rename Old' WHERE id = ?", activity.id)
        val order = orders.saveAndFlush(
            EquipmentOrder(
                recipientName = "Teste",
                totalAmount = BigDecimal("40.00"),
                billingMonth = "2026-11",
                items = listOf(
                    OrderItem(shirt.id.toString(), "Camisola", 1, BigDecimal("20.00"), "8", true, "Rename Old"),
                    OrderItem(shirt.id.toString(), "Camisola", 1, BigDecimal("10.00"), "8", true, "Rename Other"),
                ),
                kits = listOf(
                    OrderKit("Rename Old", 1, BigDecimal("30.00")),
                    OrderKit("Rename Other", 1, BigDecimal("10.00")),
                ),
            ),
        )

        val renamed = equipmentService.updateKitGroup("Rename Old", BigDecimal("35.00"), null, newName = " Rename New ")

        assertEquals("Rename New", renamed.name)
        assertEquals(BigDecimal("35.00"), renamed.price)
        assertFalse(kits.existsById("Rename Old"))
        assertEquals(
            listOf(shirt.id),
            jdbc.queryForList("SELECT item_id FROM equipment_kit_items WHERE kit_name = 'Rename New'", java.util.UUID::class.java),
        )
        assertEquals(
            "Rename New",
            jdbc.queryForObject("SELECT kit_name FROM activities WHERE id = ?", String::class.java, activity.id),
        )
        val stored = orders.findById(order.id!!).orElseThrow()
        assertEquals(listOf("Rename New", "Rename Other"), stored.kits.map { it.group })
        assertEquals(listOf("Rename New", "Rename Other"), stored.items.map { it.kitGroup })
    }

    @Test
    fun `a kit cannot take the name of another`() {
        jdbc.update("INSERT INTO equipment_kit_groups (name, price) VALUES ('Rename A', 10), ('Rename B', 10)")

        assertThrows(ConflictException::class.java) {
            equipmentService.updateKitGroup("Rename A", null, null, newName = "Rename B")
        }
    }
}
