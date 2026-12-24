package pt.adcca.controller

import com.fasterxml.jackson.databind.ObjectMapper
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.put
import pt.adcca.IntegrationTestBase

class SettingsControllerIT : IntegrationTestBase() {

    @Autowired
    private lateinit var mockMvc: MockMvc

    @Autowired
    private lateinit var objectMapper: ObjectMapper

    @Test
    fun `Should return settings`() {
        mockMvc.get("/api/v1/admin/settings")
            .andExpect {
                status { isOk() }
                jsonPath("$.siblingDiscount") { exists() }
                jsonPath("$.multiActivityDiscount") { exists() }
                jsonPath("$.paymentDayOfMonth") { exists() }
                jsonPath("$.schedulesInfoItems") { exists() }
            }
    }

    @Test
    fun `Should update settings`() {
        mockMvc.put("/api/v1/admin/settings") {
            contentType = MediaType.APPLICATION_JSON
            content = """
                {
                    "siblingDiscount": 15.00,
                    "multiActivityDiscount": 20.00,
                    "coachChildDiscount": 10.00,
                    "siblingMultiActivityCumulative": true,
                    "siblingCoachChildCumulative": false,
                    "multiActivityCoachChildCumulative": false,
                    "paymentDayOfMonth": 10,
                    "paymentDueDays": 8,
                    "paymentGraceDays": 30,
                    "paymentReminderIntervalDays": 15,
                    "birthdayEmailEnabled": true,
                    "schedulesInfoItems": ["Nota de teste"]
                }
            """.trimIndent()
        }.andExpect {
            status { isOk() }
            jsonPath("$.siblingDiscount") { value(15.0) }
            jsonPath("$.multiActivityDiscount") { value(20.0) }
            jsonPath("$.paymentDayOfMonth") { value(10) }
            jsonPath("$.schedulesInfoItems[0]") { value("Nota de teste") }
        }
    }

    @Test
    fun `Should update the educator-child discount and keep it when a page without it saves`() {
        val base = """
            "siblingDiscount": 10.00, "multiActivityDiscount": 10.00, "coachChildDiscount": 10.00,
            "siblingMultiActivityCumulative": false, "siblingCoachChildCumulative": false,
            "multiActivityCoachChildCumulative": false, "paymentDayOfMonth": 8, "paymentDueDays": 8,
            "paymentGraceDays": 30, "paymentReminderIntervalDays": 15, "birthdayEmailEnabled": false,
            "schedulesInfoItems": []
        """.trimIndent()
        mockMvc.put("/api/v1/admin/settings") {
            contentType = MediaType.APPLICATION_JSON
            content = """{ $base, "educatorChildDiscount": 25.00, "siblingEducatorChildCumulative": true,
                "multiActivityEducatorChildCumulative": false, "coachChildEducatorChildCumulative": false }"""
        }.andExpect {
            status { isOk() }
            jsonPath("$.educatorChildDiscount") { value(25.0) }
            jsonPath("$.siblingEducatorChildCumulative") { value(true) }
        }

        mockMvc.put("/api/v1/admin/settings") {
            contentType = MediaType.APPLICATION_JSON
            content = "{ $base }"
        }.andExpect {
            status { isOk() }
            jsonPath("$.educatorChildDiscount") { value(25.0) }
            jsonPath("$.siblingEducatorChildCumulative") { value(true) }
        }
    }

    @Test
    fun `Should put invoices on the payment page only when asked, and keep it when a page without it saves`() {
        val base = """
            "siblingDiscount": 10.00, "multiActivityDiscount": 10.00, "coachChildDiscount": 10.00,
            "siblingMultiActivityCumulative": false, "siblingCoachChildCumulative": false,
            "multiActivityCoachChildCumulative": false, "paymentDayOfMonth": 8, "paymentDueDays": 8,
            "paymentGraceDays": 30, "paymentReminderIntervalDays": 15, "birthdayEmailEnabled": false,
            "schedulesInfoItems": []
        """.trimIndent()
        mockMvc.get("/api/v1/admin/settings").andExpect { jsonPath("$.invoicesOnPaymentPage") { value(false) } }
        listOf("{ $base, \"invoicesOnPaymentPage\": true }", "{ $base }").forEach { body ->
            mockMvc.put("/api/v1/admin/settings") {
                contentType = MediaType.APPLICATION_JSON
                content = body
            }.andExpect {
                status { isOk() }
                jsonPath("$.invoicesOnPaymentPage") { value(true) }
            }
        }
    }

    @Test
    fun `Should trim and drop blank schedules info items and preserve order`() {
        mockMvc.put("/api/v1/admin/settings") {
            contentType = MediaType.APPLICATION_JSON
            content = """
                {
                    "siblingDiscount": 15.00,
                    "multiActivityDiscount": 20.00,
                    "coachChildDiscount": 10.00,
                    "siblingMultiActivityCumulative": true,
                    "siblingCoachChildCumulative": false,
                    "multiActivityCoachChildCumulative": false,
                    "paymentDayOfMonth": 10,
                    "paymentDueDays": 8,
                    "paymentGraceDays": 30,
                    "paymentReminderIntervalDays": 15,
                    "birthdayEmailEnabled": true,
                    "schedulesInfoItems": ["  Primeira nota  ", "", "   ", "Segunda nota"]
                }
            """.trimIndent()
        }.andExpect {
            status { isOk() }
            jsonPath("$.schedulesInfoItems.length()") { value(2) }
            jsonPath("$.schedulesInfoItems[0]") { value("Primeira nota") }
            jsonPath("$.schedulesInfoItems[1]") { value("Segunda nota") }
        }
    }

    @Test
    fun `Should persist birthday email setting`() {
        // Start from "off" regardless of what earlier tests in the shared database left behind.
        putSettings(settingsBody(paymentDay = 8, interval = 20).replace("\"birthdayEmailEnabled\": true", "\"birthdayEmailEnabled\": false"))
            .andExpect { jsonPath("$.birthdayEmailEnabled") { value(false) } }

        val requestBody = mapOf(
            "siblingDiscount" to java.math.BigDecimal("10.00"),
            "multiActivityDiscount" to java.math.BigDecimal("10.00"),
            "coachChildDiscount" to java.math.BigDecimal("10.00"),
            "siblingMultiActivityCumulative" to false,
            "siblingCoachChildCumulative" to false,
            "multiActivityCoachChildCumulative" to false,
            "paymentDayOfMonth" to 8,
            "paymentDueDays" to 8,
            "paymentGraceDays" to 30,
            "paymentReminderIntervalDays" to 15,
            "birthdayEmailEnabled" to true,
            "schedulesInfoItems" to emptyList<String>(),
        )

        mockMvc.put("/api/v1/admin/settings") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(requestBody)
        }.andExpect {
            status { isOk() }
            jsonPath("$.birthdayEmailEnabled") { value(true) }
        }
        mockMvc.get("/api/v1/admin/settings").andExpect { jsonPath("$.birthdayEmailEnabled") { value(true) } }
    }

    private fun settingsBody(paymentDay: Int, interval: Int) = """
        {
            "siblingDiscount": 15.00,
            "multiActivityDiscount": 20.00,
            "coachChildDiscount": 10.00,
            "siblingMultiActivityCumulative": true,
            "siblingCoachChildCumulative": false,
            "multiActivityCoachChildCumulative": false,
            "paymentDayOfMonth": $paymentDay,
            "paymentDueDays": 8,
            "paymentGraceDays": 30,
            "paymentReminderIntervalDays": $interval,
            "birthdayEmailEnabled": true,
            "schedulesInfoItems": []
        }
    """.trimIndent()

    private fun putSettings(body: String) = mockMvc.put("/api/v1/admin/settings") {
        contentType = MediaType.APPLICATION_JSON
        content = body
    }

    @Test
    fun `Should ignore the old letter signer fields an older client still sends`() {
        val base = """
            "siblingDiscount": 10.00, "multiActivityDiscount": 10.00, "coachChildDiscount": 10.00,
            "siblingMultiActivityCumulative": false, "siblingCoachChildCumulative": false,
            "multiActivityCoachChildCumulative": false, "paymentDayOfMonth": 8, "paymentDueDays": 8,
            "paymentGraceDays": 30, "paymentReminderIntervalDays": 15, "birthdayEmailEnabled": false,
            "schedulesInfoItems": []
        """.trimIndent()
        mockMvc.put("/api/v1/admin/settings") {
            contentType = MediaType.APPLICATION_JSON
            content = """{ $base, "letterSignerName": "Ana Silva", "letterSignerRole": "Presidente" }"""
        }.andExpect {
            status { isOk() }
            jsonPath("$.letterSignerName") { doesNotExist() }
        }
    }
}
