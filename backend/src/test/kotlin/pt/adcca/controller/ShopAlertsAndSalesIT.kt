package pt.adcca.controller

import java.math.BigDecimal
import java.time.Instant
import java.time.LocalDate
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import org.springframework.test.web.servlet.put
import pt.adcca.model.AdminNotificationKind
import pt.adcca.model.ShopRefund
import pt.adcca.model.ShopRefundSource
import pt.adcca.service.ShopSales
import pt.adcca.service.notifications.AdminNotificationService

/** What a Loja order brings to the admin bell, its email and Financeiro. */
class ShopAlertsAndSalesIT : ShopTestSupport() {

    @Autowired private lateinit var notifications: AdminNotificationService
    @Autowired private lateinit var sales: ShopSales

    private fun bellNumbers(section: String): List<String> = notifications.getNotifications().let { bell ->
        if (section == "orders") bell.shopOrders.items.map { it.orderNumber } else bell.shopRefunds.items.map { it.orderNumber }
    }

    @Test
    fun `the bell lists a paid order until it is started on, never an unpaid one`() {
        val unpaid = placeOrder()
        val paid = paidOrder()

        assertEquals(true, paid.orderNumber in bellNumbers("orders"))
        assertEquals(false, unpaid.orderNumber in bellNumbers("orders"))
        val line = notifications.pendingLines(setOf(AdminNotificationKind.SHOP_ORDERS))
            .getValue(AdminNotificationKind.SHOP_ORDERS).single { it.key == paid.id.toString() }
        assertEquals("${paid.orderNumber}, Ana Costa: 20.00 €", line.text)
        assertEquals("/admin/equipamentos/loja/${paid.id}", line.path)

        mockMvc.put("/api/v1/admin/shop/orders/${paid.id}/status") { json("""{"status":"AWAITING"}""") }
            .andExpect { status { isOk() } }

        assertEquals(false, paid.orderNumber in bellNumbers("orders"))
    }

    @Test
    fun `a refund stays in the bell until it is done and only then leaves the sales`() {
        val today = LocalDate.now()
        val order = paidOrder()
        fun counted() = sales.between(LocalDate.of(2026, 12, 24), today.plusDays(1))
            .filter { it.orderNumber == order.orderNumber }.sumOf { it.amount }
        assertEquals(BigDecimal("20.00"), counted())

        mockMvc.post("/api/v1/admin/shop/orders/${order.id}/returns") { json("""{"amount":10,"reason":"Tamanho"}""") }
            .andExpect { status { isOk() } }
        assertEquals(true, order.orderNumber in bellNumbers("refunds"))
        assertEquals(BigDecimal("20.00"), counted())

        val refund = refundRepository.findByOrderIdOrderByCreatedAtAsc(order.id!!).single()
        mockMvc.put("/api/v1/admin/shop/refunds/${refund.id}/done").andExpect { status { isOk() } }
        assertEquals(false, order.orderNumber in bellNumbers("refunds"))
        assertEquals(BigDecimal("10.00"), counted())
    }

    @Test
    fun `giving back a second payment does not touch the sales`() {
        val order = paidOrder()
        refundRepository.save(
            ShopRefund(order, ShopRefundSource.EXTRA_PAYMENT, BigDecimal("20.00"), "Pago duas vezes", Instant.now()),
        )

        val amounts = sales.between(LocalDate.of(2026, 12, 24), LocalDate.now().plusDays(1))
            .filter { it.orderNumber == order.orderNumber }.map { it.amount }

        assertEquals(listOf(BigDecimal("20.00")), amounts)
    }

    @Test
    fun `the settings list both Loja kinds`() {
        mockMvc.get("/api/v1/admin/settings/notifications").andExpect {
            status { isOk() }
            jsonPath("$.kinds[?(@.kind == 'SHOP_ORDERS')].inBell") { value(true) }
            jsonPath("$.kinds[?(@.kind == 'SHOP_REFUNDS')].byEmail") { value(false) }
        }
    }
}
