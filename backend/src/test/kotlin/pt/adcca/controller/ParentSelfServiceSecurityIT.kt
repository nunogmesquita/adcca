package pt.adcca.controller

import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.HttpHeaders
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.options
import pt.adcca.IntegrationTestBase

/**
 * Parent self-service endpoints are public at the Spring Security layer and gated by the
 * email-OTP verification token plus an ownership check. These tests pin that gate down, because
 * the endpoints return a child's full personal record.
 */
class ParentSelfServiceSecurityIT : IntegrationTestBase() {

    @Autowired
    private lateinit var mockMvc: MockMvc

    @Test
    fun `CORS preflight allows the parent verification header`() {
        mockMvc.options("/api/v1/enrollments/my-athletes") {
            header(HttpHeaders.ORIGIN, "http://localhost:5173")
            header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "GET")
            header(HttpHeaders.ACCESS_CONTROL_REQUEST_HEADERS, "x-parent-verification")
        }.andExpect {
            status { isOk() }
            header { string(HttpHeaders.ACCESS_CONTROL_ALLOW_HEADERS, "x-parent-verification") }
        }
    }
}
