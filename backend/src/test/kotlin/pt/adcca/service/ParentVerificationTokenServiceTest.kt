package pt.adcca.service

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test
import pt.adcca.config.OtpProperties

class ParentVerificationTokenServiceTest {

    private val props = OtpProperties(jwtSecret = "test-secret-at-least-32-bytes-long-xx", tokenTtlMinutes = 20)
    private val service = ParentVerificationTokenService(props)

    @Test
    fun `issued token round-trips to the verified email`() {
        val token = service.issue("maria@test.com")

        assertEquals("maria@test.com", service.verifiedEmailOrNull(token))
    }

    @Test
    fun `null or blank token yields null`() {
        assertNull(service.verifiedEmailOrNull(null))
        assertNull(service.verifiedEmailOrNull(""))
        assertNull(service.verifiedEmailOrNull("   "))
    }

    @Test
    fun `garbage token yields null`() {
        assertNull(service.verifiedEmailOrNull("not-a-jwt"))
        assertNull(service.verifiedEmailOrNull("aaa.bbb.ccc"))
    }

    @Test
    fun `token signed with a different secret is rejected`() {
        val other = ParentVerificationTokenService(
            OtpProperties(jwtSecret = "a-totally-different-secret-32-bytes-xx"),
        )
        val foreignToken = other.issue("maria@test.com")

        assertNull(service.verifiedEmailOrNull(foreignToken))
    }

    @Test
    fun `expired token is rejected`() {
        val expiredProps = OtpProperties(
            jwtSecret = "test-secret-at-least-32-bytes-long-xx",
            tokenTtlMinutes = -1,
        )
        val expiredService = ParentVerificationTokenService(expiredProps)
        val token = expiredService.issue("maria@test.com")

        // Same secret, but already expired.
        assertNull(service.verifiedEmailOrNull(token))
    }

    @Test
    fun `refresh issues a new token for the same email while the session lasts`() {
        val fresh = service.refresh(service.issue("maria@test.com"))

        assertEquals("maria@test.com", service.verifiedEmailOrNull(fresh))
    }

    @Test
    fun `refresh refuses once the session limit since the code has passed`() {
        val ended = ParentVerificationTokenService(
            OtpProperties(jwtSecret = "test-secret-at-least-32-bytes-long-xx", sessionMaxHours = 0),
        )

        assertNull(ended.refresh(ended.issue("maria@test.com")))
    }

    @Test
    fun `refresh refuses an invalid token`() {
        assertNull(service.refresh("not-a-jwt"))
        assertNull(service.refresh(null))
    }
}
