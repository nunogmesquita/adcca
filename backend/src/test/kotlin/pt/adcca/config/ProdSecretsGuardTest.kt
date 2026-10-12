package pt.adcca.config

import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertDoesNotThrow

class ProdSecretsGuardTest {

    private val strongSecret = "x".repeat(OtpProperties.MIN_SECRET_BYTES)

    private fun guard(otp: OtpProperties, ifthenpay: IfthenpayProperties = IfthenpayProperties()) =
        ProdSecretsGuard(otp, ifthenpay)

    @Test
    fun `refuses the source-controlled OTP secret`() {
        assertThrows(IllegalStateException::class.java) {
            guard(OtpProperties()).afterPropertiesSet()
        }
    }

    @Test
    fun `refuses an OTP secret shorter than 32 bytes`() {
        assertThrows(IllegalStateException::class.java) {
            guard(OtpProperties(jwtSecret = "too-short")).afterPropertiesSet()
        }
    }

    @Test
    fun `refuses an enabled ifthenpay integration with placeholder keys`() {
        assertThrows(IllegalStateException::class.java) {
            guard(OtpProperties(jwtSecret = strongSecret), IfthenpayProperties(enabled = true)).afterPropertiesSet()
        }
    }

    @Test
    fun `accepts a real OTP secret with ifthenpay disabled`() {
        assertDoesNotThrow { guard(OtpProperties(jwtSecret = strongSecret)).afterPropertiesSet() }
    }
}
