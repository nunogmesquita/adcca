package pt.adcca.controller

import java.time.Instant
import java.time.temporal.ChronoUnit
import java.util.concurrent.Callable
import java.util.concurrent.Executors
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.dao.DataIntegrityViolationException
import org.springframework.jdbc.core.JdbcTemplate
import pt.adcca.model.EquipmentOrderStatus
import pt.adcca.model.PaymentMethod
import pt.adcca.model.ShopPaymentStatus
import pt.adcca.model.ShopRefundSource
import pt.adcca.model.TransactionStatus

/** What a payment callback does to a Loja order. */
class ShopOrderSettlementIT : ShopTestSupport() {

    @Autowired
    private lateinit var jdbc: JdbcTemplate

    @Test
    fun `a payment settles the order and replaces its other payment`() {
        val order = placeOrder()
        val paid = instrument(order)
        val other = instrument(order, PaymentMethod.MBWAY_LINK)

        callback(paid, order.totalAmount).andExpect { status { isOk() } }

        val updated = reload(order)
        assertEquals(ShopPaymentStatus.PAID, updated.paymentStatus)
        assertEquals(EquipmentOrderStatus.PENDING, updated.status)
        assertNotNull(updated.paidAt)
        assertEquals(TransactionStatus.PAID, transactionRepository.findByOrderId(paid)!!.status)
        assertEquals(TransactionStatus.SUPERSEDED, transactionRepository.findByOrderId(other)!!.status)
    }

    @Test
    fun `a repeated callback changes nothing`() {
        val order = placeOrder()
        val id = instrument(order)

        repeat(2) { callback(id, order.totalAmount).andExpect { status { isOk() } } }

        assertEquals(ShopPaymentStatus.PAID, reload(order).paymentStatus)
        assertTrue(refundRepository.findAll().isEmpty())
    }

    @Test
    fun `a wrong amount is refused`() {
        val order = placeOrder()

        callback(instrument(order), "1.00".toBigDecimal()).andExpect { status { isBadRequest() } }

        assertEquals(ShopPaymentStatus.UNPAID, reload(order).paymentStatus)
    }

    @Test
    fun `two payments at once settle the order once and the other is owed back`() {
        val order = placeOrder()
        val ids = listOf(instrument(order), instrument(order, PaymentMethod.MBWAY_LINK))

        val pool = Executors.newFixedThreadPool(2)
        try {
            pool.invokeAll(ids.map { Callable { callback(it, order.totalAmount).andReturn() } }).forEach { it.get() }
        } finally {
            pool.shutdown()
        }

        val statuses = ids.map { transactionRepository.findByOrderId(it)!!.status.name }.sorted()
        assertEquals(listOf("CREDITED", "PAID"), statuses)
        val refund = refundRepository.findAll().single()
        assertEquals(ShopRefundSource.EXTRA_PAYMENT, refund.source)
        assertEquals(0, order.totalAmount.compareTo(refund.amount))
        assertEquals(ShopPaymentStatus.REFUND_DUE, reload(order).paymentStatus)
    }

    @Test
    fun `a payment for a cancelled order is owed back`() {
        val order = placeOrder()
        val id = instrument(order)
        orderRepository.save(reload(order).apply { status = EquipmentOrderStatus.CANCELLED })

        callback(id, order.totalAmount).andExpect { status { isOk() } }

        val updated = reload(order)
        assertEquals(ShopPaymentStatus.REFUND_DUE, updated.paymentStatus)
        assertNull(updated.paidAt)
    }

    @Test
    fun `a payment made after the order lapsed counts while its articles are on sale`() {
        val order = placeOrder()
        val id = instrument(order)
        lapse(order.id!!)

        callback(id, order.totalAmount, paidAt = "").andExpect { status { isOk() } }

        assertEquals(ShopPaymentStatus.PAID, reload(order).paymentStatus)
    }

    @Test
    fun `a payment made after the order lapsed is owed back once an article left the Loja`() {
        val item = article()
        val order = placeOrder(item)
        val id = instrument(order)
        lapse(order.id!!)
        itemRepository.save(item.apply { shopSoldOut = true })

        callback(id, order.totalAmount, paidAt = "").andExpect { status { isOk() } }

        assertEquals(ShopPaymentStatus.REFUND_DUE, reload(order).paymentStatus)
    }

    @Test
    fun `the database refuses a payment for nothing`() {
        val id = instrument(placeOrder())
        val error = runCatching {
            jdbc.update("UPDATE ifthenpay_transactions SET shop_order_id = NULL WHERE order_id = ?", id)
        }.exceptionOrNull()
        assertTrue(error is DataIntegrityViolationException)
    }

    private fun lapse(id: java.util.UUID) {
        val order = orderRepository.findById(id).get()
        orderRepository.save(order.apply { expiresAt = Instant.now().minus(1, ChronoUnit.HOURS) })
    }
}
