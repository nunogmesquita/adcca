package pt.adcca.service

import java.math.BigDecimal
import java.time.LocalDate
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test
import org.springframework.http.HttpMethod
import org.springframework.http.HttpStatus
import org.springframework.http.MediaType
import org.springframework.test.web.client.MockRestServiceServer
import org.springframework.test.web.client.match.MockRestRequestMatchers.content
import org.springframework.test.web.client.match.MockRestRequestMatchers.headerDoesNotExist
import org.springframework.test.web.client.match.MockRestRequestMatchers.jsonPath
import org.springframework.test.web.client.match.MockRestRequestMatchers.method
import org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo
import org.springframework.test.web.client.response.MockRestResponseCreators.withException
import org.springframework.test.web.client.response.MockRestResponseCreators.withStatus
import org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess
import pt.adcca.config.IfthenpayConfiguration
import pt.adcca.config.IfthenpayProperties
import java.time.Instant.parse

/** Contract tests: request bodies and response JSON are the ones seen against the live API. */
class IfthenpayClientTest {

    private val properties = IfthenpayProperties(
        mbKey = "MB-KEY", mbwayKey = "MBWAY-KEY", gatewayKey = "GATEWAY-KEY", backofficeKey = "BO-KEY",
        paymentsListBaseUrl = "https://list.test",
        successUrl = "https://app/ok", errorUrl = "https://app/erro", cancelUrl = "https://app/cancelado",
        apiBaseUrl = "https://api.test", enabled = true,
    )
    // The production client, so its defaults (headers above all) are part of the contract.
    private val builder = IfthenpayConfiguration().ifthenpayRestClient().mutate()
    private val server = MockRestServiceServer.bindTo(builder).build()
    private val client = IfthenpayClient(properties, builder.build())

    @Test
    fun `creates a Multibanco reference`() {
        server.expect(requestTo("https://api.test/multibanco/reference/init"))
            .andExpect(method(HttpMethod.POST))
            .andExpect(content().contentType(MediaType.APPLICATION_JSON))
            .andExpect(jsonPath("$.mbKey").value("MB-KEY"))
            .andExpect(jsonPath("$.orderId").value("100001"))
            .andExpect(jsonPath("$.amount").value("43.50"))
            .andExpect(jsonPath("$.expiryDays").value("38"))
            .andExpect(jsonPath("$.description").value("ADCCA - Pagamento 2026-11"))
            .andRespond(
                withSuccess(
                    """{"Amount":"43.50","Entity":"12537","ExpiryDate":"17-10-2026","Message":"Success",
                        "OrderId":"100001","Reference":"598026190","RequestId":"mWXatqnL6I0zUuTfQyZV","Status":"0"}""",
                    MediaType.APPLICATION_JSON,
                ),
            )

        val ref = client.createMultibancoReference("100001", BigDecimal("43.5"), "ADCCA - Pagamento 2026-11", 38)

        assertEquals(MultibancoReference("12537", "598026190", "mWXatqnL6I0zUuTfQyZV"), ref)
        server.verify()
    }

    @Test
    fun `a Multibanco error status is an exception`() {
        server.expect(requestTo("https://api.test/multibanco/reference/init"))
            .andRespond(
                withSuccess("""{"Message":"Invalid key","Status":"-1"}""", MediaType.APPLICATION_JSON),
            )

        assertThrows(IfthenpayException::class.java) {
            client.createMultibancoReference("100001", BigDecimal("10"), "x", 5)
        }
    }

    @Test
    fun `asks a phone to pay by MB WAY`() {
        server.expect(requestTo("https://api.test/spg/payment/mbway"))
            .andExpect(method(HttpMethod.POST))
            .andExpect(jsonPath("$.mbWayKey").value("MBWAY-KEY"))
            .andExpect(jsonPath("$.orderId").value("100003"))
            .andExpect(jsonPath("$.amount").value("22.00"))
            .andExpect(jsonPath("$.mobileNumber").value("351#912345678"))
            .andExpect(jsonPath("$.notificationUrl").value("https://api/result"))
            .andRespond(
                withSuccess(
                    """{"Amount":"22.00","Message":"Pending","OrderId":"100003","RequestId":"i2szvoUfPYBMWdSxqO3n",
                        "Status":"000"}""",
                    MediaType.APPLICATION_JSON,
                ),
            )

        assertEquals("i2szvoUfPYBMWdSxqO3n", askMbway("https://api/result"))
        server.verify()
    }

    @Test
    fun `an MB WAY request says whether it may have reached the phone`() {
        listOf(
            withSuccess("""{"Status":"122","RequestId":"x"}""", MediaType.APPLICATION_JSON) to false,
            withStatus(HttpStatus.BAD_REQUEST) to false,
            withStatus(HttpStatus.BAD_GATEWAY) to true,
            withException(java.net.SocketTimeoutException("Read timed out")) to true,
            withException(java.net.SocketTimeoutException("Connect timed out")) to false,
            withException(java.net.ConnectException("Connection refused")) to false,
        ).forEach { (answer, unknown) ->
            server.reset()
            server.expect(requestTo("https://api.test/spg/payment/mbway")).andRespond(answer)
            assertEquals(unknown, assertThrows(IfthenpayException::class.java) { askMbway(null) }.outcomeUnknown)
        }
    }

    @Test
    fun `reads how an MB WAY request stands`() {
        mapOf(
            "000" to MbwayStatus.PAID,
            "020" to MbwayStatus.REFUSED,
            "101" to MbwayStatus.EXPIRED,
            "122" to MbwayStatus.FAILED,
            "123" to MbwayStatus.WAITING,
        ).forEach { (code, status) ->
            server.reset()
            server.expect(requestTo("https://api.test/spg/payment/mbway/status?mbWayKey=MBWAY-KEY&requestId=req-1"))
                .andRespond(withSuccess("""{"Status":"$code","RequestId":"req-1"}""", MediaType.APPLICATION_JSON))
            assertEquals(status, client.mbwayStatus("req-1"))
        }
    }

    @Test
    fun `signs a result as ifthenpay's documentation does`() {
        assertEquals(
            "d7d2fd272233f0102e6dd0e50969025481cdfe3abb87cc3f135f74cfb47b2561",
            MbwayPaymentService.sign("order_4567811.5536jvlEhUYeknQ8PHKprR", "AAA-000000"),
        )
    }

    private fun askMbway(notificationUrl: String?) =
        client.requestMbway("100003", BigDecimal("22"), "912345678", "ADCCA - Loja L-0001", notificationUrl)

    @Test
    fun `creates an MB WAY Pay By Link restricted to the MB WAY account`() {
        server.expect(requestTo("https://api.test/gateway/pinpay/GATEWAY-KEY"))
            .andExpect(method(HttpMethod.POST))
            .andExpect(jsonPath("$.id").value("100002"))
            .andExpect(jsonPath("$.amount").value("58.00"))
            .andExpect(jsonPath("$.lang").value("pt"))
            .andExpect(jsonPath("$.expiredate").value("20261117"))
            .andExpect(jsonPath("$.accounts").value("MBWAY|MBWAY-KEY"))
            .andExpect(jsonPath("$.selected_method").value("2"))
            .andExpect(jsonPath("$.success_url").value("https://app/ok"))
            .andExpect(jsonPath("$.error_url").value("https://app/erro"))
            .andExpect(jsonPath("$.cancel_url").value("https://app/cancelado"))
            .andRespond(
                withSuccess(
                    """{"PinCode":"0210021629","PinpayUrl":"https://pinpay.pt/0210021629",
                        "RedirectUrl":"https://pinpay.pt/KqfgyoYz5X"}""",
                    MediaType.APPLICATION_JSON,
                ),
            )

        val link = client.createMbwayPayByLink("100002", BigDecimal("58"), "x", LocalDate.of(2026, 11, 17))

        assertEquals(MbwayPayByLink("https://pinpay.pt/KqfgyoYz5X", "0210021629"), link)
        server.verify()
    }

    @Test
    fun `falls back to the pinpay url when there is no redirect url`() {
        server.expect(requestTo("https://api.test/gateway/pinpay/GATEWAY-KEY"))
            .andRespond(withSuccess("""{"PinCode":"1","PinpayUrl":"https://pinpay.pt/1"}""", MediaType.APPLICATION_JSON))

        assertEquals("https://pinpay.pt/1", client.createMbwayPayByLink("1", BigDecimal.TEN, "x", LocalDate.now()).url)
    }

    @Test
    fun `lists payments from the XML wrapped JSON`() {
        val xml = """<?xml version="1.0" encoding="utf-8"?>
            <string xmlns="http://tempuri.org/">[
            {"Entidade":"MB","SubEntidade":null,"Referencia":"598026190","Valor":"43,5","Id":"100001",
             "DtHrPagamento":"16-10-2026 10:30:00","Processamento":"x","Terminal":"y","Tarifa":"0,9",
             "ValorLiquido":"42,6","CodigoErro":null,"MensagemErro":null},
            {"Entidade":"MBWAY","SubEntidade":null,"Referencia":"","Valor":"58","Id":"100002",
             "DtHrPagamento":"17-10-2026 09:00:00"},
            {"Entidade":"MB","Valor":"oops","Id":"7"}]</string>""".trimIndent()
        server.expect(
            requestTo(
                "https://list.test/ifmbws/ifmbws.asmx/getPaymentsJsonWithSandBox?chavebackoffice=BO-KEY" +
                    "&entidade=&subentidade=&dtHrInicio=10-10-2026%2000%3A00%3A00&dtHrFim=17-10-2026%2023%3A59%3A59" +
                    "&referencia=&valor=&sandbox=0",
            ),
        ).andExpect(method(HttpMethod.GET))
            // ifthenpay answers 500 "Invalid request" to this GET when it carries a JSON Content-Type.
            .andExpect(headerDoesNotExist("Content-Type"))
            .andRespond(withSuccess(xml, MediaType.TEXT_XML))

        val payments = client.listPayments(
            java.time.LocalDateTime.of(2026, 10, 10, 0, 0, 0),
            java.time.LocalDateTime.of(2026, 10, 17, 23, 59, 59),
        )

        assertEquals(2, payments.size)
        assertEquals("MB", payments[0].entity)
        assertEquals("598026190", payments[0].reference)
        assertEquals(BigDecimal("43.5"), payments[0].amount)
        assertEquals("100001", payments[0].orderId)
        assertEquals(parse("2026-10-16T09:30:00Z"), payments[0].paidAt)
        assertEquals(BigDecimal("58"), payments[1].amount)
        server.verify()
    }

    @Test
    fun `an empty payments answer is an empty list`() {
        server.expect(requestTo(org.hamcrest.Matchers.startsWith("https://list.test/")))
            .andRespond(withSuccess("""<string xmlns="http://tempuri.org/"></string>""", MediaType.TEXT_XML))

        assertEquals(emptyList<ListedPayment>(), client.listPayments(java.time.LocalDateTime.now(), java.time.LocalDateTime.now()))
    }

    @Test
    fun `a payments answer cut short is an exception`() {
        server.expect(requestTo(org.hamcrest.Matchers.startsWith("https://list.test/")))
            .andRespond(withSuccess("""<string xmlns="http://tempuri.org/">[{"Entidade":"MB",</string>""", MediaType.TEXT_XML))

        val e = assertThrows(IfthenpayException::class.java) {
            client.listPayments(java.time.LocalDateTime.now(), java.time.LocalDateTime.now())
        }
        assertEquals("List of Payments: unreadable payments", e.message)
    }

    @Test
    fun `an HTTP failure becomes an exception without leaking the gateway key`() {
        server.expect(requestTo("https://api.test/gateway/pinpay/GATEWAY-KEY"))
            .andRespond(withStatus(HttpStatus.INTERNAL_SERVER_ERROR))

        val e = assertThrows(IfthenpayException::class.java) {
            client.createMbwayPayByLink("1", BigDecimal.TEN, "x", LocalDate.now())
        }
        assertFalse(e.message!!.contains("GATEWAY-KEY"))
    }

    @Test
    fun `a network failure keeps the backoffice key out of the whole cause chain`() {
        // Given the payments list can't be reached (the error message names the full URL)
        server.expect(requestTo(org.hamcrest.Matchers.startsWith("https://list.test/")))
            .andRespond { throw java.net.SocketTimeoutException("Read timed out") }

        // When
        val e = assertThrows(IfthenpayException::class.java) {
            client.listPayments(java.time.LocalDateTime.now(), java.time.LocalDateTime.now())
        }

        // Then nothing that gets logged holds the key, and the kind of failure is still told
        val chain = generateSequence<Throwable>(e) { it.cause }.joinToString("\n") { it.toString() }
        assertFalse(chain.contains(properties.backofficeKey), chain)
        assertEquals(true, e.message!!.contains("SocketTimeoutException"), e.message)
    }

    @Test
    fun `a refusal says who answered and how, without the key the page echoes`() {
        // Given a firewall refuses the payments list with an HTML page that repeats the request URL
        server.expect(requestTo(org.hamcrest.Matchers.startsWith("https://list.test/")))
            .andRespond(
                withStatus(HttpStatus.FORBIDDEN)
                    .header("Server", "cloudflare")
                    .contentType(MediaType.TEXT_HTML)
                    .body("<html><head><title>Attention Required!</title></head>\n<body>Blocked: " +
                        "https://list.test/x?chavebackoffice=BO-KEY</body></html>"),
            )

        // When
        val e = assertThrows(IfthenpayException::class.java) {
            client.listPayments(java.time.LocalDateTime.now(), java.time.LocalDateTime.now())
        }

        // Then the server and the start of the reply are told, the key is not
        val message = e.message!!
        assertEquals(true, message.contains("HTTP 403, server=cloudflare, reply=\"Attention Required! Blocked:"), message)
        assertFalse(message.contains("BO-KEY"), message)
        assertFalse(message.contains("<"), message)
    }

    @Test
    fun `an error with no body or server header keeps the short message`() {
        server.expect(requestTo("https://api.test/gateway/pinpay/GATEWAY-KEY"))
            .andRespond(withStatus(HttpStatus.FORBIDDEN))

        val e = assertThrows(IfthenpayException::class.java) {
            client.createMbwayPayByLink("1", BigDecimal.TEN, "x", LocalDate.now())
        }

        assertEquals("Pay By Link: ifthenpay call failed (Forbidden: Forbidden, HTTP 403)", e.message)
    }
}
