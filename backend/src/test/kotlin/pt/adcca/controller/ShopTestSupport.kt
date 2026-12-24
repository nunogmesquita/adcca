package pt.adcca.controller

import java.math.BigDecimal
import java.time.Instant
import java.time.temporal.ChronoUnit
import java.util.UUID
import org.junit.jupiter.api.AfterEach
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.test.context.TestPropertySource
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.MockHttpServletRequestDsl
import org.springframework.test.web.servlet.get
import pt.adcca.IntegrationTestBase
import pt.adcca.model.EquipmentItem
import pt.adcca.model.IfthenpayTransaction
import pt.adcca.model.PaymentMethod
import pt.adcca.model.ShopOrder
import pt.adcca.repository.EquipmentItemRepository
import pt.adcca.repository.IfthenpayTransactionRepository
import pt.adcca.repository.ShopOrderRepository
import pt.adcca.repository.ShopRefundRepository
import pt.adcca.service.NewShopOrder
import pt.adcca.service.ShopCartLine
import pt.adcca.service.ShopOrderService

/** Articles, orders and payments for the Loja tests; ifthenpay is on, so callbacks are accepted. */
@TestPropertySource(properties = ["app.ifthenpay.enabled=true"])
abstract class ShopTestSupport : IntegrationTestBase() {

    @Autowired
    protected lateinit var mockMvc: MockMvc

    @Autowired
    protected lateinit var itemRepository: EquipmentItemRepository

    @Autowired
    protected lateinit var orderRepository: ShopOrderRepository

    @Autowired
    protected lateinit var refundRepository: ShopRefundRepository

    @Autowired
    protected lateinit var transactionRepository: IfthenpayTransactionRepository

    @Autowired
    protected lateinit var shopOrders: ShopOrderService

    private val created = mutableListOf<UUID>()

    // The equipment list is seeded and kept between tests, so what a test adds goes.
    @AfterEach
    fun removeArticles() = itemRepository.deleteAllById(created)

    protected fun article(
        name: String = "Cachecol",
        price: String = "10.00",
        sizes: List<String>? = null,
        change: EquipmentItem.() -> Unit = {},
    ): EquipmentItem = itemRepository.save(
        EquipmentItem(name = name, category = "Extra", price = BigDecimal(price), availableSizes = sizes, inShop = true)
            .apply(change),
    ).also { created.add(it.id!!) }

    protected fun newOrder(vararg lines: ShopCartLine, total: String, email: String = "ana@exemplo.pt") = NewShopOrder(
        clientRequestId = UUID.randomUUID(),
        name = "Ana Costa",
        email = email,
        phone = "912345678",
        lines = lines.toList(),
        expectedTotal = BigDecimal(total),
    )

    protected fun placeOrder(item: EquipmentItem = article(), quantity: Int = 2, size: String? = null): ShopOrder =
        shopOrders.place(
            newOrder(
                ShopCartLine(item.id!!, size, quantity),
                total = item.price.multiply(BigDecimal(quantity)).toPlainString(),
            ),
        )

    protected fun instrument(order: ShopOrder, method: PaymentMethod = PaymentMethod.MULTIBANCO): String {
        val orderId = transactionRepository.nextOrderId().toString()
        transactionRepository.save(
            IfthenpayTransaction(
                shopOrder = order,
                orderId = orderId,
                method = method,
                amount = order.totalAmount,
                expiresAt = Instant.now().plus(1, ChronoUnit.DAYS),
            ),
        )
        return orderId
    }

    protected fun callback(
        orderId: String,
        amount: BigDecimal,
        paidAt: String = "24-12-2026 10:30:00",
        requestId: String = "req-1",
    ) = mockMvc.get("/api/v1/webhooks/ifthenpay") {
        param("key", "test-apk")
        param("orderId", orderId)
        param("amount", amount.toPlainString())
        param("requestId", requestId)
        param("payment_datetime", paidAt)
        param("payment_method", "MB")
    }

    protected fun paidOrder(item: EquipmentItem = article(), quantity: Int = 2, size: String? = null): ShopOrder {
        val order = placeOrder(item, quantity, size)
        callback(instrument(order), order.totalAmount).andExpect { status { isOk() } }
        return reload(order)
    }

    protected fun reload(order: ShopOrder): ShopOrder = orderRepository.findById(order.id!!).get()

    protected fun MockHttpServletRequestDsl.json(body: String) {
        contentType = MediaType.APPLICATION_JSON
        content = body
    }
}
