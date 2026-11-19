package pt.adcca.service

import java.math.BigDecimal
import java.time.LocalDate
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import pt.adcca.error.BadRequestException
import pt.adcca.model.EquipmentOrder
import pt.adcca.model.EquipmentOrderStatus
import pt.adcca.model.OrderItem

class EquipmentDeliveryTest {

    private val today = LocalDate.of(2026, 12, 3)
    private val later = LocalDate.of(2027, 1, 17)

    private fun order(status: EquipmentOrderStatus = EquipmentOrderStatus.AWAITING, vararg delivered: Boolean) =
        EquipmentOrder(
            items = listOf(
                OrderItem("shirt", "Camisola", 1, size = "M", delivered = delivered.getOrElse(0) { false }),
                OrderItem("shorts", "Calções", 1, size = "S", delivered = delivered.getOrElse(1) { false }),
                OrderItem("socks", "Meias", 2, delivered = delivered.getOrElse(2) { false }),
            ),
            totalAmount = BigDecimal("40.00"),
            billingMonth = "2026-12",
            status = status,
        )

    @Test
    fun `ticking some lines makes the order partly delivered and dates them`() {
        val order = order()
        EquipmentDelivery.setDelivered(order, setOf(0), true, today)

        assertEquals(EquipmentOrderStatus.PARTIALLY_DELIVERED, order.status)
        assertEquals(today, order.items[0].deliveredOn)
        assertFalse(order.items[1].delivered)
    }

    @Test
    fun `ticking the last lines on another day completes the order and keeps the first dates`() {
        val order = order()
        EquipmentDelivery.setDelivered(order, setOf(0), true, today)
        EquipmentDelivery.setDelivered(order, setOf(1, 2), true, later)

        assertEquals(EquipmentOrderStatus.COMPLETED, order.status)
        assertEquals(listOf(today, later, later), order.items.map { it.deliveredOn })
    }

    @Test
    fun `unticking clears the date and the status follows back to awaiting`() {
        val order = order()
        EquipmentDelivery.setDelivered(order, setOf(0, 1, 2), true, today)
        EquipmentDelivery.setDelivered(order, setOf(2), false, today)
        assertEquals(EquipmentOrderStatus.PARTIALLY_DELIVERED, order.status)
        assertNull(order.items[2].deliveredOn)

        EquipmentDelivery.setDelivered(order, setOf(0, 1), false, today)
        assertEquals(EquipmentOrderStatus.AWAITING, order.status)
    }

    @Test
    fun `ticking a registered order works and unticking it all returns to registered`() {
        val order = order(EquipmentOrderStatus.PENDING)
        // Unticking straight away (a misclick) keeps it registered.
        EquipmentDelivery.setDelivered(order, setOf(0), false, today)
        assertEquals(EquipmentOrderStatus.PENDING, order.status)

        EquipmentDelivery.setDelivered(order, setOf(0), true, today)
        assertEquals(EquipmentOrderStatus.PARTIALLY_DELIVERED, order.status)
    }

    @Test
    fun `a cancelled order and unknown lines can't be ticked`() {
        assertThrows<BadRequestException> {
            EquipmentDelivery.setDelivered(order(EquipmentOrderStatus.CANCELLED), setOf(0), true, today)
        }
        assertThrows<BadRequestException> { EquipmentDelivery.setDelivered(order(), setOf(3), true, today) }
        assertThrows<BadRequestException> { EquipmentDelivery.setDelivered(order(), emptySet(), true, today) }
    }

    @Test
    fun `completing by hand ticks the remaining lines with today and keeps earlier dates`() {
        val order = order()
        EquipmentDelivery.setDelivered(order, setOf(0), true, today)
        EquipmentDelivery.applyManualStatus(order, EquipmentOrderStatus.COMPLETED, later)

        assertEquals(EquipmentOrderStatus.COMPLETED, order.status)
        assertEquals(listOf(today, later, later), order.items.map { it.deliveredOn })
    }

    @Test
    fun `partly delivered can't be picked by hand`() {
        assertThrows<BadRequestException> {
            EquipmentDelivery.applyManualStatus(order(), EquipmentOrderStatus.PARTIALLY_DELIVERED, today)
        }
    }

    @Test
    fun `an order with a delivered line can't go back or be cancelled`() {
        for (status in listOf(EquipmentOrderStatus.PENDING, EquipmentOrderStatus.AWAITING, EquipmentOrderStatus.CANCELLED)) {
            val order = order(EquipmentOrderStatus.PARTIALLY_DELIVERED, true)
            assertThrows<BadRequestException> { EquipmentDelivery.applyManualStatus(order, status, today) }
            assertEquals(EquipmentOrderStatus.PARTIALLY_DELIVERED, order.status)
        }
        assertThrows<BadRequestException> { EquipmentDelivery.requireNoDeliveries(order(delivered = booleanArrayOf(true))) }
    }

    @Test
    fun `an order with nothing delivered moves freely`() {
        val order = order(EquipmentOrderStatus.AWAITING)
        EquipmentDelivery.applyManualStatus(order, EquipmentOrderStatus.CANCELLED, today)
        assertEquals(EquipmentOrderStatus.CANCELLED, order.status)
        EquipmentDelivery.requireNoDeliveries(order)
    }

    @Test
    fun `an edit carries delivered lines over and lets undelivered ones go`() {
        val old = order(EquipmentOrderStatus.PARTIALLY_DELIVERED, true).items
            .mapIndexed { i, l -> if (i == 0) l.copy(deliveredOn = today) else l }
        val rebuilt = listOf(
            OrderItem("socks", "Meias", 2),
            OrderItem("shirt", "Camisola", 1, size = "M"),
        )

        val carried = EquipmentDelivery.carryOver(old, rebuilt)

        assertFalse(carried[0].delivered)
        assertTrue(carried[1].delivered)
        assertEquals(today, carried[1].deliveredOn)
    }

    @Test
    fun `an edit can't drop or change a delivered line`() {
        val old = order(EquipmentOrderStatus.PARTIALLY_DELIVERED, true).items
        assertThrows<BadRequestException> {
            EquipmentDelivery.carryOver(old, listOf(OrderItem("shorts", "Calções", 1, size = "S")))
        }
        assertThrows<BadRequestException> {
            EquipmentDelivery.carryOver(old, listOf(OrderItem("shirt", "Camisola", 1, size = "L")))
        }
        assertThrows<BadRequestException> {
            EquipmentDelivery.carryOver(old, listOf(OrderItem("shirt", "Camisola", 2, size = "M")))
        }
    }
}
