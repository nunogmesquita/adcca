package pt.adcca.config

import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertDoesNotThrow

class ProdSecretsGuardTest {

    private val strongSecret = "x".repeat(OtpProperties.MIN_SECRET_BYTES)

    private fun guard(
        otp: OtpProperties,
        ifthenpay: IfthenpayProperties = IfthenpayProperties(),
        frontendUrl: String = "https://d202ndkvgr2ql2.cloudfront.net",
    ) = ProdSecretsGuard(otp, ifthenpay, frontendUrl)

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
    fun `refuses an enabled ifthenpay integration with one key still a placeholder`() {
        val allSet = IfthenpayProperties(
            enabled = true, mbKey = "a", mbwayKey = "b", backofficeKey = "c", gatewayKey = "d", antiPhishingKey = "e",
            successUrl = "https://adcca.pt/s", errorUrl = "https://adcca.pt/e", cancelUrl = "https://adcca.pt/c",
        )
        assertDoesNotThrow { guard(OtpProperties(jwtSecret = strongSecret), allSet).afterPropertiesSet() }
        assertThrows(IllegalStateException::class.java) {
            guard(OtpProperties(jwtSecret = strongSecret), allSet.copy(mbwayKey = IfthenpayProperties.PLACEHOLDER_KEY))
                .afterPropertiesSet()
        }
    }

    @Test
    fun `refuses an enabled ifthenpay integration whose redirect URL still points at localhost`() {
        val realKeys = IfthenpayProperties(
            enabled = true, mbKey = "a", mbwayKey = "b", backofficeKey = "c", gatewayKey = "d", antiPhishingKey = "e",
            successUrl = "https://adcca.pt/pagamento/sucesso",
            errorUrl = "https://adcca.pt/pagamento/erro",
            cancelUrl = "https://adcca.pt/pagamento/cancelado",
        )
        assertDoesNotThrow { guard(OtpProperties(jwtSecret = strongSecret), realKeys).afterPropertiesSet() }
        assertThrows(IllegalStateException::class.java) {
            guard(OtpProperties(jwtSecret = strongSecret), realKeys.copy(cancelUrl = "http://localhost:5173/x"))
                .afterPropertiesSet()
        }
    }

    @Test
    fun `accepts a real OTP secret with ifthenpay disabled`() {
        assertDoesNotThrow { guard(OtpProperties(jwtSecret = strongSecret)).afterPropertiesSet() }
    }

    @Test
    fun `refuses a site address that is not one https origin`() {
        listOf("https://adcca.pt,https://www.adcca.pt", "http://adcca.pt", "", "https://adcca.pt/").forEach { url ->
            assertThrows(IllegalStateException::class.java) {
                guard(OtpProperties(jwtSecret = strongSecret), frontendUrl = url).afterPropertiesSet()
            }
        }
        assertDoesNotThrow { guard(OtpProperties(jwtSecret = strongSecret), frontendUrl = "https://adcca.pt").afterPropertiesSet() }
    }

    @Test
    fun `refuses to start without the SPA's app client id`() {
        assertThrows(IllegalStateException::class.java) {
            ProdSecretsGuard(OtpProperties(jwtSecret = strongSecret), IfthenpayProperties(), "https://adcca.pt", "")
                .afterPropertiesSet()
        }
    }
}
