package pt.adcca.service

import com.nimbusds.jwt.JWTClaimsSet
import java.time.Duration
import java.time.Instant
import org.springframework.stereotype.Service
import pt.adcca.config.OtpProperties

/**
 * Issues and validates the short-lived, self-issued "parent verification" token (HS256).
 *
 * This is deliberately SEPARATE from the Cognito OAuth2 resource-server token used for admin/coach:
 * it is signed with our own secret, carries only the verified parent email as subject, and is
 * transported in a dedicated header (not the Cognito Authorization bearer), so the two token
 * systems never collide.
 */
@Service
class ParentVerificationTokenService(
    private val otpProperties: OtpProperties,
) {

    private val tokens = SignedTokens(otpProperties.jwtSecret, ISSUER)

    /** Issues a token whose subject is the (already normalized) verified email. */
    fun issue(verifiedEmail: String): String = sign(verifiedEmail, authTime = Instant.now())

    /**
     * Swaps a still-valid token for a fresh one, keeping the moment the code was typed. A parent who
     * keeps using the portal is not asked for a new code every hour, but never for longer than
     * [OtpProperties.sessionMaxHours] after that code.
     * @return the new token, or null when [token] is invalid, expired or past the session limit.
     */
    fun refresh(token: String?): String? {
        val claims = tokens.claimsOrNull(token) ?: return null
        val email = emailOf(claims) ?: return null
        val authTime = authTimeOf(claims)
        val limit = authTime.plusSeconds(otpProperties.sessionMaxHours * SECONDS_PER_HOUR)
        return if (Instant.now().isBefore(limit)) sign(email, authTime) else null
    }

    private fun sign(verifiedEmail: String, authTime: Instant): String =
        tokens.issue(Duration.ofMinutes(otpProperties.tokenTtlMinutes)) {
            subject(verifiedEmail)
            claim(AUTH_TIME, authTime.epochSecond)
        }

    /**
     * Validates the token's signature, issuer and expiry.
     * @return the verified email (subject), or null if the token is missing/invalid/expired.
     */
    fun verifiedEmailOrNull(token: String?): String? = tokens.claimsOrNull(token)?.let(::emailOf)

    private fun emailOf(claims: JWTClaimsSet): String? = claims.subject?.trim()?.lowercase()?.ifBlank { null }

    /** Tokens issued before the claim existed fall back to their own issue time. */
    private fun authTimeOf(claims: JWTClaimsSet): Instant =
        (claims.getClaim(AUTH_TIME) as? Number)?.toLong()?.let(Instant::ofEpochSecond)
            ?: claims.issueTime?.toInstant()
            ?: Instant.EPOCH

    companion object {
        /** Request header carrying the token on gated parent self-service calls. */
        const val HEADER = "X-Parent-Verification"
        private const val ISSUER = "adcca-parent-verification"
        private const val SECONDS_PER_HOUR = 3600L
        private const val AUTH_TIME = "auth_time"
    }
}
