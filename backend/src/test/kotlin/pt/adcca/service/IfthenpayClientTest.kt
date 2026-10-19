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
import org.springframework.test.web.client.match.MockRestRequestMatchers.jsonPath
import org.springframework.test.web.client.match.MockRestRequestMatchers.method
import org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo
import org.springframework.test.web.client.response.MockRestResponseCreators.withStatus
import org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess
import org.springframework.web.client.RestClient
import pt.adcca.config.IfthenpayProperties

/** Contract tests: request bodies and response JSON are the ones seen against the live API. */
class IfthenpayClientTest {

    private val properties = IfthenpayProperties(
        mbKey = "MB-KEY", mbwayKey = "MBWAY-KEY", gatewayKey = "GATEWAY-KEY",
        successUrl = "https://app/ok", errorUrl = "https://app/erro", cancelUrl = "https://app/cancelado",
        apiBaseUrl = "https://api.test", enabled = true,
    )
    private val builder = RestClient.builder()
    private val server = MockRestServiceServer.bindTo(builder).build()
    private val client = IfthenpayClient(properties, builder.build())

    @Test
    fun `creates a Multibanco reference`() {
        server.expect(requestTo("https://api.test/multibanco/reference/init"))
            .andExpect(method(HttpMethod.POST))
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
    fun `an HTTP failure becomes an exception without leaking the gateway key`() {
        server.expect(requestTo("https://api.test/gateway/pinpay/GATEWAY-KEY"))
            .andRespond(withStatus(HttpStatus.INTERNAL_SERVER_ERROR))

        val e = assertThrows(IfthenpayException::class.java) {
            client.createMbwayPayByLink("1", BigDecimal.TEN, "x", LocalDate.now())
        }
        assertFalse(e.message!!.contains("GATEWAY-KEY"))
    }
}
