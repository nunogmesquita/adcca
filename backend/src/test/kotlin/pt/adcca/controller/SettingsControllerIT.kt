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

    private fun settingsBody(paymentDay: Int, interval: Int, seasonEnd: String = "") = """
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
            "schedulesInfoItems": []$seasonEnd
        }
    """.trimIndent()

    private fun putSettings(body: String) = mockMvc.put("/api/v1/admin/settings") {
        contentType = MediaType.APPLICATION_JSON
        content = body
    }

    @Test
    fun `saves season end without touching payment settings`() {
        putSettings(settingsBody(paymentDay = 12, interval = 22)).andExpect { status { isOk() } }

        putSettings(settingsBody(12, 22, seasonEnd = """, "seasonEndMonth": 6, "seasonEndDay": 30""")).andExpect {
            status { isOk() }
            jsonPath("$.seasonEndMonth") { value(6) }
            jsonPath("$.seasonEndDay") { value(30) }
            jsonPath("$.paymentDayOfMonth") { value(12) }
            jsonPath("$.paymentReminderIntervalDays") { value(22) }
        }
    }

    @Test
    fun `saving payment settings without season end keeps the stored season end`() {
        putSettings(settingsBody(10, 20, seasonEnd = """, "seasonEndMonth": 8, "seasonEndDay": 15"""))
            .andExpect { status { isOk() } }

        putSettings(settingsBody(paymentDay = 9, interval = 21)).andExpect {
            status { isOk() }
            jsonPath("$.paymentDayOfMonth") { value(9) }
            jsonPath("$.paymentReminderIntervalDays") { value(21) }
            jsonPath("$.seasonEndMonth") { value(8) }
            jsonPath("$.seasonEndDay") { value(15) }
        }
    }

    @Test
    fun `rejects an impossible season end date and saves nothing`() {
        putSettings(settingsBody(11, 23, seasonEnd = """, "seasonEndMonth": 7, "seasonEndDay": 31"""))
            .andExpect { status { isOk() } }

        putSettings(settingsBody(5, 6, seasonEnd = """, "seasonEndMonth": 2, "seasonEndDay": 31"""))
            .andExpect { status { isBadRequest() } }

        mockMvc.get("/api/v1/admin/settings").andExpect {
            jsonPath("$.paymentDayOfMonth") { value(11) }
            jsonPath("$.seasonEndMonth") { value(7) }
            jsonPath("$.seasonEndDay") { value(31) }
        }
    }
}
