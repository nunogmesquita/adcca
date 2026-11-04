package pt.adcca.config

import org.springframework.boot.context.properties.ConfigurationProperties

/**
 * Email-OTP gating configuration for parent self-service actions.
 *
 * ## Production
 * The JWT signing secret comes from Secrets Manager (`adcca/app-secrets`, key `otpJwtSecret`) and
 * is injected by the refresh script as APP_OTP_JWT_SECRET. [ProdSecretsGuard] refuses to start
 * the prod profile with the local default below.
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
     * Wrong codes for one email, across all its codes, that lock it for [lockoutMinutes]. Unlike
     * [maxAttempts], requesting a new code does not reset this count.
     */
    val maxFailures: Int = 10,

    /** Window in which [maxFailures] wrong codes must happen; older failures are forgotten. */
    val failureWindowMinutes: Long = 60,

    /** How long an email stays locked (no code requests or confirmations) after [maxFailures]. */
    val lockoutMinutes: Long = 60,

    /**
     * Minimum seconds between code requests for the same email (anti email-bombing).
     * A new request within this window reuses/does not resend.
     */
    val requestIntervalSeconds: Long = 60,

    /**
     * Lifetime of the issued verification token (JWT), in minutes. The parent portal renews it while
     * the parent is active, as the admin panel does with its 1-hour token.
     */
    val tokenTtlMinutes: Long = 60,

    /** How long after typing the code a parent may keep renewing the token, in hours. */
    val sessionMaxHours: Long = 12,

    /**
     * HS256 signing secret for the self-issued verification token. MUST be >= 32 bytes.
     */
    val jwtSecret: String = LOCAL_DEV_JWT_SECRET,
) {
    companion object {
        /** Local-only default. Public in source control, so never acceptable in prod. */
        const val LOCAL_DEV_JWT_SECRET = "local-dev-otp-secret-change-me-please-32b+"
        const val MIN_SECRET_BYTES = 32
    }
}
