package pt.adcca.config

import org.springframework.boot.context.properties.ConfigurationProperties

/**
 * Email-OTP gating configuration for parent self-service actions.
 *
 * ## Production
 * TODO: Store the JWT signing secret in AWS Secrets Manager and inject via env var
 *       APP_OTP_JWT_SECRET (referenced in application-prod.yaml as ${APP_OTP_JWT_SECRET}).
 *       The secret must be at least 32 bytes for HS256.
 */
@ConfigurationProperties(prefix = "app.otp")
data class OtpProperties(
    /** Number of digits in the generated code. */
    val codeLength: Int = 6,

    /** How long a code remains valid, in minutes. */
    val ttlMinutes: Long = 10,

    /** Maximum confirm attempts before a challenge is invalidated. */
    val maxAttempts: Int = 5,

    /**
     * Minimum seconds between code requests for the same email (anti email-bombing).
     * A new request within this window reuses/does not resend.
     */
    val requestIntervalSeconds: Long = 60,

    /** Lifetime of the issued verification token (JWT), in minutes. */
    val tokenTtlMinutes: Long = 20,

    /**
     * HS256 signing secret for the self-issued verification token. MUST be >= 32 bytes.
     * TODO: move to AWS Secrets Manager for prod.
     */
    val jwtSecret: String = "local-dev-otp-secret-change-me-please-32b+",
)
