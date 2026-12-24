package pt.adcca.controller

import java.time.Instant
import java.time.temporal.ChronoUnit
import org.hamcrest.Matchers.hasSize
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import org.springframework.test.web.servlet.put
import pt.adcca.error.Messages
import pt.adcca.model.EquipmentOrderStatus
import pt.adcca.model.ShopOrder
import pt.adcca.service.ShopOrderAdminService

class AdminShopControllerIT : ShopTestSupport() {

    @Autowired
    private lateinit var admin: ShopOrderAdminService

    private fun url(order: ShopOrder, path: String = "") = "/api/v1/admin/shop/orders/${order.id}$path"

    private fun setStatus(order: ShopOrder, status: String) =
        mockMvc.put(url(order, "/status")) { json("""{"status":"$status"}""") }

    @Test
    fun `orders are listed with their lines and payment status`() {
        val order = paidOrder()

        mockMvc.get("/api/v1/admin/shop/orders").andExpect {
            status { isOk() }
            jsonPath("$", hasSize<Any>(1))
            jsonPath("$[0].orderNumber") { value(order.orderNumber) }
            jsonPath("$[0].paymentStatus") { value("PAID") }
            jsonPath("$[0].items[0].quantity") { value(2) }
        }
        mockMvc.get(url(order)).andExpect {
            jsonPath("$.payments", hasSize<Any>(1))
            jsonPath("$.refundable") { value(20.0) }
        }
    }

    @Test
    fun `an unpaid order can only be cancelled`() {
        val order = placeOrder()

        setStatus(order, "AWAITING").andExpect {
            status { isBadRequest() }
            jsonPath("$.detail") { value(Messages.SHOP_ORDER_NOT_PAID) }
        }
        setStatus(order, "CANCELLED").andExpect {
            status { isOk() }
            jsonPath("$.order.paymentStatus") { value("UNPAID") }
            jsonPath("$.refunds", hasSize<Any>(0))
        }
    }

    @Test
    fun `cancelling a paid order owes the money back until it is ticked as returned`() {
        val order = paidOrder()

        setStatus(order, "CANCELLED").andExpect {
            jsonPath("$.order.paymentStatus") { value("REFUND_DUE") }
            jsonPath("$.refunds[0].amount") { value(20.0) }
        }
        setStatus(order, "AWAITING").andExpect { status { isBadRequest() } }

        val refund = refundRepository.findAll().single()
        mockMvc.put("/api/v1/admin/shop/refunds/${refund.id}/done").andExpect {
            jsonPath("$.order.paymentStatus") { value("REFUNDED") }
        }
    }

    @Test
    fun `lines are ticked as delivered and the status follows`() {
        val order = paidOrder()

        mockMvc.put(url(order, "/lines/delivered")) { json("""{"lineIndexes":[0],"delivered":true}""") }
            .andExpect { jsonPath("$.order.status") { value("COMPLETED") } }
        setStatus(order, "CANCELLED").andExpect { status { isBadRequest() } }
    }

    @Test
    fun `a return is owed back, and never more than was paid`() {
        val order = paidOrder()

        mockMvc.post(url(order, "/returns")) { json("""{"amount":5,"reason":"Defeito"}""") }.andExpect {
            jsonPath("$.order.paymentStatus") { value("REFUND_DUE") }
            jsonPath("$.refundable") { value(15.0) }
        }
        mockMvc.post(url(order, "/returns")) { json("""{"amount":15.01,"reason":"Defeito"}""") }
            .andExpect { status { isBadRequest() } }

        mockMvc.put("/api/v1/admin/shop/refunds/${refundRepository.findAll().single().id}/done")
            .andExpect { jsonPath("$.order.paymentStatus") { value("PAID") } }
    }

    @Test
    fun `the size of a line changes only while it is still to hand over`() {
        val order = paidOrder(article(sizes = listOf("S", "M")), quantity = 1, size = "S")

        mockMvc.put(url(order, "/lines/0/size")) { json("""{"size":"M"}""") }
            .andExpect { jsonPath("$.order.items[0].size") { value("M") } }
        mockMvc.put(url(order, "/lines/0/size")) { json("""{"size":"XXL"}""") }
            .andExpect { status { isBadRequest() } }
        setStatus(order, "COMPLETED").andExpect { status { isOk() } }
        mockMvc.put(url(order, "/lines/0/size")) { json("""{"size":"S"}""") }
            .andExpect { status { isBadRequest() } }
    }

    @Test
    fun `a contact is corrected`() {
        val order = paidOrder()
        mockMvc.put(url(order, "/contact")) {
            json("""{"name":"Ana Costa","email":"ana.costa@exemplo.pt","phone":"912345679"}""")
        }.andExpect { jsonPath("$.order.buyerEmail") { value("ana.costa@exemplo.pt") } }
        mockMvc.put(url(order, "/contact")) { json("""{"name":"Ana","email":"x","phone":"2"}""") }
            .andExpect { status { isBadRequest() } }
    }

    @Test
    fun `personal data is erased once nothing is pending`() {
        val order = paidOrder()
        mockMvc.post(url(order, "/erase-personal-data")).andExpect { status { isBadRequest() } }

        setStatus(order, "COMPLETED").andExpect { status { isOk() } }
        mockMvc.post(url(order, "/erase-personal-data")).andExpect {
            jsonPath("$.order.erased") { value(true) }
            jsonPath("$.order.buyerName") { value(null) }
            jsonPath("$.order.totalAmount") { value(20.0) }
        }
        mockMvc.put(url(order, "/contact")) {
            json("""{"name":"Ana Costa","email":"ana@exemplo.pt","phone":"912345679"}""")
        }.andExpect { status { isBadRequest() } }
    }

    @Test
    fun `unpaid orders lose the buyer's data thirty days after they lapse`() {
        val old = placeOrder()
        val recent = placeOrder()
        orderRepository.save(reload(old).apply { expiresAt = Instant.now().minus(31, ChronoUnit.DAYS) })

        assertEquals(1, admin.eraseLapsed())

        assertNull(reload(old).buyerEmail)
        assertNotNull(reload(recent).buyerEmail)
    }

    @Test
    fun `several orders change status together`() {
        val orders = listOf(paidOrder(), paidOrder())
        mockMvc.put("/api/v1/admin/shop/orders/bulk-status") {
            json("""{"ids":["${orders[0].id}","${orders[1].id}"],"status":"AWAITING"}""")
        }.andExpect { status { isOk() } }
        assertEquals(setOf(EquipmentOrderStatus.AWAITING), orders.map { reload(it).status }.toSet())
    }

    @Test
    fun `the pick-up email skips unpaid orders`() {
        val orders = listOf(paidOrder(), placeOrder())
        mockMvc.post("/api/v1/admin/shop/orders/pickup-email") {
            json("""{"ids":["${orders[0].id}","${orders[1].id}"]}""")
        }.andExpect {
            // Email is off in tests, so the paid one counts as not sent.
            jsonPath("$.failed") { value(1) }
            jsonPath("$.skipped") { value(1) }
        }
        mockMvc.post(url(orders[0], "/pickup-email")) { json("""{"lineIndexes":[7]}""") }
            .andExpect { status { isBadRequest() } }
    }
}
