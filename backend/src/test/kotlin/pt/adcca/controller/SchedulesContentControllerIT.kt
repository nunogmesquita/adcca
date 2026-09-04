package pt.adcca.controller

import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.get
import pt.adcca.IntegrationTestBase

class SchedulesContentControllerIT : IntegrationTestBase() {

    @Autowired
    private lateinit var mockMvc: MockMvc

    @Test
    fun `Should return discount percentages and info items without authentication`() {
        mockMvc.get("/api/v1/schedules-content")
            .andExpect {
                status { isOk() }
                jsonPath("$.siblingDiscount") { exists() }
                jsonPath("$.multiActivityDiscount") { exists() }
                jsonPath("$.infoItems") { isArray() }
            }
    }

    @Test
    fun `Should not expose payment day or cumulative settings`() {
        mockMvc.get("/api/v1/schedules-content")
            .andExpect {
                status { isOk() }
                jsonPath("$.paymentDayOfMonth") { doesNotExist() }
                jsonPath("$.siblingMultiActivityCumulative") { doesNotExist() }
                jsonPath("$.birthdayEmailEnabled") { doesNotExist() }
            }
    }
}
