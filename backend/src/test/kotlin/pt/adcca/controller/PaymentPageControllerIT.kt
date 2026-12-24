package pt.adcca.controller

import java.math.BigDecimal
import java.time.Instant
import java.time.LocalDate
import java.time.temporal.ChronoUnit
import java.util.concurrent.Callable
import java.util.concurrent.Executors
import org.hamcrest.Matchers.containsString
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test
import org.mockito.kotlin.any
import org.mockito.kotlin.anyOrNull
import org.mockito.kotlin.argumentCaptor
import org.mockito.kotlin.eq
import org.mockito.kotlin.never
import org.mockito.kotlin.times
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.test.context.TestPropertySource
import org.springframework.test.context.bean.override.mockito.MockitoBean
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import pt.adcca.model.AssociationSettings
import pt.adcca.model.EquipmentOrderStatus
import pt.adcca.model.IfthenpayTransaction
import pt.adcca.model.Invoice
import pt.adcca.model.InvoiceStatus
import pt.adcca.model.Parent
import pt.adcca.model.PaymentMethod
import pt.adcca.model.ShopOrder
import pt.adcca.model.ShopPaymentStatus
import pt.adcca.model.TransactionStatus
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.AssociationSettingsRepository
import pt.adcca.repository.InvoiceRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.service.IfthenpayClient
import pt.adcca.service.IfthenpayException
import pt.adcca.service.MbwayPaymentService
import pt.adcca.service.MbwayStatus
import pt.adcca.service.MbwayStatusScheduler
import pt.adcca.service.MultibancoReference
import pt.adcca.service.ParentVerificationTokenService

/** The payment page from the outside, with ifthenpay played by a mock. */
@TestPropertySource(properties = ["app.ifthenpay.notification-base-url=https://api.test/"])
class PaymentPageControllerIT : ShopTestSupport() {

    @MockitoBean
    private lateinit var ifthenpay: IfthenpayClient

    @Autowired
    private lateinit var invoiceRepository: InvoiceRepository

    @Autowired
    private lateinit var parentRepository: ParentRepository

    @Autowired
    private lateinit var scheduler: MbwayStatusScheduler

    @Autowired
    private lateinit var settings: AssociationSettingsRepository

    @Autowired
    private lateinit var parentTokens: ParentVerificationTokenService

    private var phone = 910_000_000 + (System.nanoTime() % 9_000_000).toInt()

    /** A number no other test has used, so the limit per number stays out of the way. */
    private fun nextPhone() = (++phone).toString()

    private fun invoice(status: InvoiceStatus = InvoiceStatus.SENT): Invoice = invoiceRepository.save(
        Invoice(
            parent = parentRepository.save(
                Parent(name = "Maria", email = "pay-${System.nanoTime()}@test.com", relation = ParentRelation.MAE),
            ),
            referenceMonth = "2027-01",
            grossAmount = BigDecimal("43.50"),
            netAmount = BigDecimal("43.50"),
            status = status,
            dueDate = LocalDate.now().plusDays(5),
        ),
    )

    private fun page(token: String) = mockMvc.get("/api/v1/pay/$token")

    private fun askMbway(token: String, amount: String, phone: String = nextPhone()) =
        mockMvc.post("/api/v1/pay/$token/mbway") { json("""{"phone":"$phone","amount":$amount}""") }

    private fun askReference(token: String, amount: String) =
        mockMvc.post("/api/v1/pay/$token/multibanco") { json("""{"amount":$amount}""") }

    private fun ifthenpayTakes(requestId: String) {
        whenever(ifthenpay.requestMbway(any(), any(), any(), any(), anyOrNull())).thenReturn(requestId)
        whenever(ifthenpay.mbwayStatus(any())).thenReturn(MbwayStatus.WAITING)
    }

    private fun requestsOf(order: ShopOrder): List<IfthenpayTransaction> =
        transactionRepository.findAllByShopOrderId(order.id!!).filter { it.method == PaymentMethod.MBWAY_DIRECT }

    private fun result(request: IfthenpayTransaction, requestId: String, status: String, signature: String? = null) =
        mockMvc.post("/api/v1/webhooks/ifthenpay/mbway/${request.orderId}") {
            header(
                "X-Ifthenpay-Signature",
                signature
                    ?: MbwayPaymentService.sign("${request.orderId}${request.amount}$requestId", "test-mbway-key"),
            )
            json("""{"RequestId":"$requestId","Status":"$status","UpdateAt":"24-12-2026 10:30:00","Message":"x"}""")
        }

    @Test
    fun `a Loja order is asked for on the phone and paid by the signed result`() {
        ifthenpayTakes("req-A")
        val order = placeOrder()
        page(order.accessToken).andExpect {
            status { isOk() }
            jsonPath("$.kind") { value("SHOP") }
            jsonPath("$.subject") { value(order.orderNumber) }
            jsonPath("$.state") { value("OPEN") }
            jsonPath("$.lines[0].quantity") { value(2) }
            jsonPath("$.lines[0].price") { exists() }
        }

        askMbway(order.accessToken, "20.00", "912345678").andExpect {
            status { isOk() }
            jsonPath("$.mbway.state") { value("WAITING") }
            jsonPath("$.mbway.phoneEnd") { value("678") }
        }
        val request = requestsOf(order).single()
        verify(ifthenpay).requestMbway(
            eq(request.orderId),
            any(),
            eq("912345678"),
            eq("ADCCA - Loja ${order.orderNumber}"),
            eq("https://api.test/api/v1/webhooks/ifthenpay/mbway/${request.orderId}"),
        )

        result(request, "req-A", "000").andExpect { status { isOk() } }
        assertEquals(ShopPaymentStatus.PAID, reload(order).paymentStatus)
        page(order.accessToken).andExpect { jsonPath("$.state") { value("PAID") } }
        // Sent again, or followed by the usual callback: nothing more happens.
        result(request, "req-A", "000").andExpect { status { isOk() } }
        assertEquals(0, refundRepository.count())
    }

    @Test
    fun `the portal sends an invoice to this page once the setting says so`() {
        whenever(ifthenpay.createMultibancoReference(any(), any(), any(), any()))
            .thenReturn(MultibancoReference("12537", "598026190", "req-P"))
        settings.save(settings.findById(1L).orElseGet { AssociationSettings() }.apply { invoicesOnPaymentPage = true })
        val invoice = invoice()

        mockMvc.get("/api/v1/parent/invoices/${invoice.id}") {
            header(ParentVerificationTokenService.HEADER, parentTokens.issue(invoice.parent.email))
        }.andExpect {
            status { isOk() }
            jsonPath("$.paymentToken") { value(invoice.paymentToken) }
            jsonPath("$.mbway") { value(null as Any?) }
        }
        verify(ifthenpay, never()).createMbwayPayByLink(any(), any(), any(), any())
        mockMvc.get("/api/v1/admin/invoices/${invoice.id}").andExpect {
            jsonPath("$.paymentToken") { value(invoice.paymentToken) }
        }
        page(invoice.paymentToken).andExpect { jsonPath("$.multibanco.reference") { value("598026190") } }
    }

    @Test
    fun `an invoice is paid from its link, which names no one`() {
        ifthenpayTakes("req-I")
        val invoice = invoice()
        page(invoice.paymentToken).andExpect {
            jsonPath("$.kind") { value("INVOICE") }
            jsonPath("$.subject") { value("2027-01") }
            jsonPath("$.amount") { value(43.5) }
            content { string(org.hamcrest.Matchers.not(containsString("Maria"))) }
        }
        askMbway(invoice.paymentToken, "43.50").andExpect { status { isOk() } }
        val request = transactionRepository.findAllByInvoiceId(invoice.id!!).single()

        result(request, "req-I", "000").andExpect { status { isOk() } }

        val paid = invoiceRepository.findById(invoice.id!!).get()
        assertEquals(InvoiceStatus.PAID, paid.status)
        assertEquals(Instant.parse("2026-12-24T10:30:00Z"), paid.paidAt)
    }

    @Test
    fun `a result with a wrong signature changes nothing`() {
        ifthenpayTakes("req-S")
        val order = placeOrder()
        askMbway(order.accessToken, "20.00")
        val request = requestsOf(order).single()

        result(request, "req-S", "000", signature = "0".repeat(64)).andExpect { status { isBadRequest() } }
        result(request, "other", "000").andExpect { status { isBadRequest() } }
        mockMvc.post("/api/v1/webhooks/ifthenpay/mbway/999999999") { json("""{"RequestId":"x","Status":"000"}""") }
            .andExpect { status { isBadRequest() } }

        assertEquals(ShopPaymentStatus.UNPAID, reload(order).paymentStatus)
    }

    @Test
    fun `a refused request can be asked for again, and only one waits at a time`() {
        ifthenpayTakes("req-R")
        val order = placeOrder()
        askMbway(order.accessToken, "20.00")
        askMbway(order.accessToken, "20.00").andExpect {
            status { isConflict() }
            jsonPath("$.code") { value("MBWAY_WAITING") }
        }

        result(requestsOf(order).single(), "req-R", "020").andExpect { status { isOk() } }
        page(order.accessToken).andExpect {
            jsonPath("$.state") { value("OPEN") }
            jsonPath("$.mbway.state") { value("REFUSED") }
        }
        askMbway(order.accessToken, "20.00").andExpect { jsonPath("$.mbway.state") { value("WAITING") } }
        assertEquals(2, requestsOf(order).size)
    }

    @Test
    fun `when ifthenpay does not answer the request waits and is never sent twice`() {
        whenever(ifthenpay.requestMbway(any(), any(), any(), any(), anyOrNull()))
            .thenThrow(IfthenpayException("timeout", outcomeUnknown = true))
        val order = placeOrder()

        askMbway(order.accessToken, "20.00").andExpect { jsonPath("$.mbway.state") { value("WAITING") } }
        askMbway(order.accessToken, "20.00").andExpect { status { isConflict() } }
        verify(ifthenpay, times(1)).requestMbway(any(), any(), any(), any(), anyOrNull())

        // It had reached the phone after all: the result brings the request id we never got.
        result(requestsOf(order).single(), "req-late", "000").andExpect { status { isOk() } }
        assertEquals(ShopPaymentStatus.PAID, reload(order).paymentStatus)
    }

    @Test
    fun `a request ifthenpay turns down is over, and says nothing was charged`() {
        whenever(ifthenpay.requestMbway(any(), any(), any(), any(), anyOrNull())).thenThrow(IfthenpayException("999"))
        val order = placeOrder()

        askMbway(order.accessToken, "20.00").andExpect {
            status { isServiceUnavailable() }
            jsonPath("$.detail", containsString("Nada foi cobrado"))
        }
        assertEquals(TransactionStatus.FAILED, requestsOf(order).single().status)
    }

    @Test
    fun `opening the page or the check every minute finds a payment whose result got lost`() {
        ifthenpayTakes("req-P")
        val seen = placeOrder()
        askMbway(seen.accessToken, "20.00")
        whenever(ifthenpay.mbwayStatus(any())).thenReturn(MbwayStatus.PAID)
        val closed = placeOrder()
        val request = waiting(closed, "req-Q", Instant.now().plusSeconds(60))

        scheduler.run()

        assertEquals(TransactionStatus.PAID, transactionRepository.findById(request.id!!).get().status)
        assertEquals(ShopPaymentStatus.PAID, reload(closed).paymentStatus)
        // Asked at most every 5 seconds: the first page view was moments ago.
        page(seen.accessToken).andExpect { status { isOk() } }
    }

    private fun waiting(order: ShopOrder, requestId: String?, expiresAt: Instant) = transactionRepository.save(
        IfthenpayTransaction(
            shopOrder = order,
            orderId = transactionRepository.nextOrderId().toString(),
            method = PaymentMethod.MBWAY_DIRECT,
            amount = order.totalAmount,
            requestId = requestId,
            expiresAt = expiresAt,
        ),
    )

    @Test
    fun `a request nobody answered in time is over`() {
        whenever(ifthenpay.mbwayStatus(any())).thenReturn(MbwayStatus.WAITING)
        val order = placeOrder()
        waiting(order, "req-old", Instant.now().minusSeconds(60))
        val lost = placeOrder()
        waiting(lost, null, Instant.now().minusSeconds(60))

        page(order.accessToken).andExpect { jsonPath("$.mbway.state") { value("EXPIRED") } }
        page(lost.accessToken).andExpect { jsonPath("$.mbway.state") { value("EXPIRED") } }
    }

    @Test
    fun `a Multibanco reference is issued once and lasts until the order's last day`() {
        whenever(ifthenpay.createMultibancoReference(any(), any(), any(), any()))
            .thenReturn(MultibancoReference("12537", "598026190", "mb-1"))
        val order = placeOrder()

        repeat(2) {
            askReference(order.accessToken, "20.00").andExpect {
                status { isOk() }
                jsonPath("$.multibanco.reference") { value("598026190") }
            }
        }

        val days = argumentCaptor<Long>()
        verify(ifthenpay, times(1)).createMultibancoReference(any(), any(), any(), days.capture())
        assertEquals(3L, days.firstValue)
        val reference = transactionRepository.findAllByShopOrderId(order.id!!).single()
        assertEquals(order.expiresAt.truncatedTo(ChronoUnit.SECONDS), reference.expiresAt)

        // Paying the reference while an MB WAY request waits: the first settles it, the second is owed back.
        ifthenpayTakes("req-2")
        askMbway(order.accessToken, "20.00").andExpect { status { isOk() } }
        callback(reference.orderId, order.totalAmount, requestId = "mb-1").andExpect { status { isOk() } }
        result(requestsOf(order).single(), "req-2", "000").andExpect { status { isOk() } }
        assertEquals(ShopPaymentStatus.REFUND_DUE, reload(order).paymentStatus)
    }

    @Test
    fun `Multibanco says to try later when ifthenpay fails`() {
        whenever(ifthenpay.createMultibancoReference(any(), any(), any(), any())).thenThrow(IfthenpayException("down"))
        askReference(placeOrder().accessToken, "20.00").andExpect { status { isServiceUnavailable() } }
    }

    @Test
    fun `nothing is asked for when the amount or the state changed`() {
        val order = placeOrder()
        askMbway(order.accessToken, "1.00").andExpect {
            status { isConflict() }
            jsonPath("$.code") { value("PAYMENT_CHANGED") }
            jsonPath("$.detail", containsString("20,00"))
        }
        orderRepository.save(reload(order).apply { status = EquipmentOrderStatus.CANCELLED })
        askReference(order.accessToken, "20.00").andExpect { status { isConflict() } }
        page(order.accessToken).andExpect { jsonPath("$.state") { value("CLOSED") } }

        listOf(InvoiceStatus.DRAFT, InvoiceStatus.CANCELLED, InvoiceStatus.SUSPENDED).forEach {
            page(invoice(it).paymentToken).andExpect { jsonPath("$.state") { value("CLOSED") } }
        }
        page("no-such-token").andExpect { status { isNotFound() } }
        verify(ifthenpay, never()).requestMbway(any(), any(), any(), any(), anyOrNull())
    }

    @Test
    fun `only Portuguese mobile numbers are asked, and one number only so often`() {
        val order = placeOrder()
        listOf("212345678", "91234567", "+351912345678", "").forEach {
            askMbway(order.accessToken, "20.00", it).andExpect { status { isBadRequest() } }
        }

        whenever(ifthenpay.requestMbway(any(), any(), any(), any(), anyOrNull())).thenThrow(IfthenpayException("no"))
        val sameNumber = nextPhone()
        repeat(5) { askMbway(order.accessToken, "20.00", sameNumber).andExpect { status { isServiceUnavailable() } } }
        askMbway(order.accessToken, "20.00", sameNumber).andExpect {
            status { isTooManyRequests() }
            header { exists("Retry-After") }
        }
    }

    @Test
    fun `two people asking at once make one request`() {
        ifthenpayTakes("req-T")
        val order = placeOrder()
        val pool = Executors.newFixedThreadPool(2)
        val answers = try {
            pool.invokeAll(List(2) { Callable { askMbway(order.accessToken, "20.00").andReturn().response.status } })
                .map { it.get() }
        } finally {
            pool.shutdown()
        }
        assertEquals(listOf(200, 409), answers.sorted())
        assertEquals(1, requestsOf(order).size)
    }

    @Test
    fun `an MB WAY callback that can't be matched is acknowledged and not believed`() {
        ifthenpayTakes("req-C")
        val order = placeOrder()
        askMbway(order.accessToken, "20.00")
        val request = requestsOf(order).single()

        mbwayCallback("", null).andExpect { status { isOk() } }
        mbwayCallback("not-ours", null).andExpect { status { isOk() } }
        mbwayCallback(request.orderId, null).andExpect { status { isOk() } }
        assertEquals(ShopPaymentStatus.UNPAID, reload(order).paymentStatus)

        // With the request id in the address, the callback settles it even without an order id.
        mbwayCallback("", "req-C").andExpect { status { isOk() } }
        assertEquals(ShopPaymentStatus.PAID, reload(order).paymentStatus)
    }

    private fun mbwayCallback(orderId: String, requestId: String?) = mockMvc.get("/api/v1/webhooks/ifthenpay") {
        param("key", "test-apk")
        param("orderId", orderId)
        param("amount", "20.00")
        param("payment_method", "MBWAY")
        requestId?.let { param("requestId", it) }
    }

    @Test
    fun `every invoice has its own token`() {
        val first = invoice()
        assertNotEquals(first.paymentToken, invoice().paymentToken)
        assertNull(orderRepository.findByAccessToken(first.paymentToken))
    }
}
