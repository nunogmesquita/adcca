package pt.adcca.controller

import java.time.Instant
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.HttpHeaders
import org.springframework.http.MediaType
import org.springframework.security.crypto.password.PasswordEncoder
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.options
import org.springframework.test.web.servlet.post
import pt.adcca.IntegrationTestBase
import pt.adcca.model.OtpChallenge
import pt.adcca.repository.OtpChallengeRepository

/**
 * Parent self-service endpoints are public at the Spring Security layer and gated by the
 * email-OTP verification token plus an ownership check. These tests pin that gate down, because
 * the endpoints return a child's full personal record.
 */
class ParentSelfServiceSecurityIT : IntegrationTestBase() {

    @Autowired
    private lateinit var mockMvc: MockMvc

    @Autowired
    private lateinit var otpChallengeRepository: OtpChallengeRepository

    @Autowired
    private lateinit var passwordEncoder: PasswordEncoder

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

    @Test
    fun `OTP confirmation locks out after the maximum number of wrong codes`() {
        val email = "lockout-${System.nanoTime()}@test.com"
        otpChallengeRepository.save(
            OtpChallenge(
                email = email,
                codeHash = requireNotNull(passwordEncoder.encode(RIGHT_CODE)),
                expiresAt = Instant.now().plusSeconds(600),
            ),
        )

        // Each wrong code is rejected and counted; the counter must survive the request's rollback.
        repeat(MAX_ATTEMPTS) {
            confirm(email, WRONG_CODE).andExpect { status { isBadRequest() } }
        }

        // Even the right code is refused once the cap is reached.
        confirm(email, RIGHT_CODE).andExpect { status { isTooManyRequests() } }
    }

    private fun confirm(email: String, code: String) =
        mockMvc.post("/api/v1/enrollments/verify/confirm") {
            contentType = MediaType.APPLICATION_JSON
            content = """{"email":"$email","code":"$code"}"""
        }

    private companion object {
        const val MAX_ATTEMPTS = 5
        const val RIGHT_CODE = "123456"
        const val WRONG_CODE = "000000"
    }
}
