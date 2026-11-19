package pt.adcca.repository

import java.math.BigDecimal
import java.nio.charset.StandardCharsets.UTF_8
import java.time.LocalDate
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.core.io.ClassPathResource
import org.springframework.jdbc.core.JdbcTemplate
import pt.adcca.IntegrationTestBase
import pt.adcca.model.EquipmentOrder
import pt.adcca.model.EquipmentOrderStatus
import pt.adcca.model.OrderItem
import pt.adcca.model.Parent
import pt.adcca.model.PaymentStatus
import pt.adcca.model.enums.ParentRelation

class EquipmentOrderRepositoryIT : IntegrationTestBase() {

    @Autowired private lateinit var orders: EquipmentOrderRepository
    @Autowired private lateinit var parents: ParentRepository
    @Autowired private lateinit var jdbc: JdbcTemplate

    private fun order(
        parent: Parent,
        month: String,
        status: EquipmentOrderStatus = EquipmentOrderStatus.PENDING,
        payment: PaymentStatus = PaymentStatus.NOT_INVOICED,
    ) = orders.saveAndFlush(
        EquipmentOrder(
            parent = parent,
            recipientName = "Teste",
            totalAmount = BigDecimal("10.00"),
            billingMonth = month,
            status = status,
            paymentStatus = payment,
        ),
    )

    @Test
    fun `billable orders are the valid, not yet invoiced ones due by the month`() {
        val parent = parents.saveAndFlush(
            Parent(name = "Bill", email = "bill-${System.nanoTime()}@test.com", relation = ParentRelation.MAE),
        )
        val due = order(parent, "2026-11")
        val missedEarlier = order(parent, "2026-10")
        order(parent, "2026-12") // not due yet
        order(parent, "2026-11", payment = PaymentStatus.INVOICED)
        order(parent, "2026-11", payment = PaymentStatus.PAID)
        order(parent, "2026-11", status = EquipmentOrderStatus.CANCELLED)

        val billable = orders.findBillable(parent.id!!, "2026-11")

        assertEquals(setOf(due.id, missedEarlier.id), billable.map { it.id }.toSet())
    }

    @Test
    fun `line deliveries round-trip, old lines without them still load, and the backfill ticks completed orders`() {
        val parent = parents.saveAndFlush(
            Parent(name = "Entregas", email = "deliv-${System.nanoTime()}@test.com", relation = ParentRelation.MAE),
        )
        val partial = order(parent, "2026-12", EquipmentOrderStatus.PARTIALLY_DELIVERED)
        partial.items = listOf(
            OrderItem("a", "Camisola", 1, delivered = true, deliveredOn = LocalDate.of(2026, 12, 3)),
            OrderItem("b", "Calções", 1),
        )
        orders.saveAndFlush(partial)
        assertEquals(
            listOf(true to LocalDate.of(2026, 12, 3), false to null),
            orders.findById(partial.id!!).get().items.map { it.delivered to it.deliveredOn },
        )

        val completed = order(parent, "2026-12", EquipmentOrderStatus.COMPLETED)
        jdbc.update(
            "UPDATE equipment_orders SET items = '[{\"itemId\": \"x\", \"name\": \"Meias\", \"quantity\": 2}]'::jsonb WHERE id = ?",
            completed.id,
        )
        assertFalse(orders.findById(completed.id!!).get().items.single().delivered)

        jdbc.execute(ClassPathResource("db/migration/V21__backfill_completed_order_deliveries.sql").getContentAsString(UTF_8))

        val backfilled = orders.findById(completed.id!!).get().items.single()
        assertTrue(backfilled.delivered)
        assertNull(backfilled.deliveredOn)
        assertEquals(2, backfilled.quantity)
        assertFalse(orders.findById(partial.id!!).get().items[1].delivered)
    }
}
