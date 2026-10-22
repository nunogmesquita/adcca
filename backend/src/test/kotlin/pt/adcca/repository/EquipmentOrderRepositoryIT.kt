package pt.adcca.repository

import java.math.BigDecimal
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import pt.adcca.IntegrationTestBase
import pt.adcca.model.EquipmentOrder
import pt.adcca.model.EquipmentOrderStatus
import pt.adcca.model.Parent
import pt.adcca.model.PaymentStatus
import pt.adcca.model.enums.ParentRelation

class EquipmentOrderRepositoryIT : IntegrationTestBase() {

    @Autowired private lateinit var orders: EquipmentOrderRepository
    @Autowired private lateinit var parents: ParentRepository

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
}
