package pt.adcca.controller

import com.fasterxml.jackson.databind.ObjectMapper
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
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
                    "birthdayEmailEnabled": true
                }
            """.trimIndent()
        }.andExpect {
            status { isOk() }
            jsonPath("$.siblingDiscount") { value(15.0) }
            jsonPath("$.multiActivityDiscount") { value(20.0) }
            jsonPath("$.paymentDayOfMonth") { value(10) }
        }
    }

    @Test
    fun `Should persist birthday email setting and expose birthday template`() {
        mockMvc.get("/api/v1/admin/settings")
            .andExpect {
                status { isOk() }
                jsonPath("$.birthdayEmailEnabled") { value(false) }
            }

        val requestBody = mapOf(
            "siblingDiscount" to java.math.BigDecimal("10.00"),
            "multiActivityDiscount" to java.math.BigDecimal("10.00"),
            "coachChildDiscount" to java.math.BigDecimal("10.00"),
            "siblingMultiActivityCumulative" to false,
            "siblingCoachChildCumulative" to false,
            "multiActivityCoachChildCumulative" to false,
            "paymentDayOfMonth" to 8,
            "birthdayEmailEnabled" to true,
        )

        mockMvc.put("/api/v1/admin/settings") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(requestBody)
        }.andExpect {
            status { isOk() }
            jsonPath("$.birthdayEmailEnabled") { value(true) }
        }

        mockMvc.get("/api/v1/admin/email-templates")
            .andExpect {
                status { isOk() }
                jsonPath("$[?(@.templateKey == 'BIRTHDAY_CONGRATULATIONS')]") { isNotEmpty() }
            }
    }

    // --- Admin Invite ---

    @Test
    fun `Should invite a new admin by email and return 204`() {
        mockMvc.post("/api/v1/admin/settings/admins") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(mapOf("email" to "new-admin@example.com"))
        }.andExpect {
            status { isNoContent() }
        }
    }

    @Test
    fun `Should invite existing user as admin and return 204`() {
        mockMvc.post("/api/v1/admin/settings/admins") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(mapOf("email" to "existing-admin@example.com"))
        }.andExpect {
            status { isNoContent() }
        }
    }

    @Test
    fun `Should return 400 when inviting admin with invalid email`() {
        mockMvc.post("/api/v1/admin/settings/admins") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(mapOf("email" to "not-an-email"))
        }.andExpect {
            status { isBadRequest() }
        }
    }

    @Test
    fun `Should return 400 when inviting admin with blank email`() {
        mockMvc.post("/api/v1/admin/settings/admins") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(mapOf("email" to ""))
        }.andExpect {
            status { isBadRequest() }
        }
    }
}
