package pt.adcca.config

import org.springframework.beans.factory.InitializingBean
import org.springframework.beans.factory.annotation.Value
import org.springframework.context.annotation.Profile
import org.springframework.stereotype.Component

/**
 * Fails prod startup when a secret is still at its source-controlled default.
 *
 * The defaults in [OtpProperties] and [IfthenpayProperties] exist so local runs work without
 * setup. In prod they would let anyone forge parent verification tokens or webhook callbacks, so
 * refusing to boot is safer than running with them.
 */
@Component
@Profile("prod")
class ProdSecretsGuard(
    private val otpProperties: OtpProperties,
    private val ifthenpayProperties: IfthenpayProperties,
    @Value($$"${app.frontend-url:}") private val frontendUrl: String,
    @Value($$"${cognito.client-id:}") private val cognitoClientId: String = "set",
) : InitializingBean {

    override fun afterPropertiesSet() {
        val problems = buildList {
            // Without it a token issued to any app client of the pool would be accepted.
            if (cognitoClientId.isBlank()) add("cognito.client-id is unset; set COGNITO_CLIENT_ID")
            if (!SINGLE_HTTPS_ORIGIN.matches(frontendUrl)) {
                add("app.frontend-url must be one https origin (set APP_FRONTEND_URL), not '$frontendUrl'")
            }
            val otpSecret = otpProperties.jwtSecret
            if (otpSecret == OtpProperties.LOCAL_DEV_JWT_SECRET) {
                add("app.otp.jwt-secret is the local default; set APP_OTP_JWT_SECRET")
            } else if (otpSecret.toByteArray(Charsets.UTF_8).size < OtpProperties.MIN_SECRET_BYTES) {
                add("app.otp.jwt-secret must be at least ${OtpProperties.MIN_SECRET_BYTES} bytes")
            }
            if (ifthenpayProperties.enabled) {
                val keys = listOf(
                    "mb-key" to ifthenpayProperties.mbKey,
                    "mbway-key" to ifthenpayProperties.mbwayKey,
                    "backoffice-key" to ifthenpayProperties.backofficeKey,
                    "gateway-key" to ifthenpayProperties.gatewayKey,
                    "anti-phishing-key" to ifthenpayProperties.antiPhishingKey,
                )
                keys.filter { (_, value) -> value == IfthenpayProperties.PLACEHOLDER_KEY || value.isBlank() }
                    .forEach { (name, _) -> add("app.ifthenpay.$name is unset while ifthenpay is enabled") }
                val urls = listOf(
                    "success-url" to ifthenpayProperties.successUrl,
                    "error-url" to ifthenpayProperties.errorUrl,
                    "cancel-url" to ifthenpayProperties.cancelUrl,
                    "api-base-url" to ifthenpayProperties.apiBaseUrl,
                    "notification-base-url" to ifthenpayProperties.notificationBaseUrl,
                )
                urls.filter { (_, value) -> "localhost" in value }
                    .forEach { (name, _) -> add("app.ifthenpay.$name points at localhost while ifthenpay is enabled") }
            }
        }
        check(problems.isEmpty()) { "Refusing to start with insecure configuration: ${problems.joinToString("; ")}" }
    }

    private companion object {
        val SINGLE_HTTPS_ORIGIN = Regex("^https://[^,/\\s]+$")
    }
}
