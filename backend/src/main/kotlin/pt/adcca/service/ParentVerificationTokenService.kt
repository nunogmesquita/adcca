package pt.adcca.service

import com.nimbusds.jose.JWSAlgorithm
import com.nimbusds.jose.JWSHeader
import com.nimbusds.jose.crypto.MACSigner
import com.nimbusds.jose.crypto.MACVerifier
import com.nimbusds.jwt.JWTClaimsSet
import com.nimbusds.jwt.SignedJWT
import java.time.Instant
import java.util.Date
import org.slf4j.LoggerFactory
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

    private val log = LoggerFactory.getLogger(ParentVerificationTokenService::class.java)
    private val secretBytes: ByteArray = otpProperties.jwtSecret.toByteArray(Charsets.UTF_8)

    /** Issues a token whose subject is the (already normalized) verified email. */
    fun issue(verifiedEmail: String): String = sign(verifiedEmail, authTime = Instant.now())

    /**
     * Swaps a still-valid token for a fresh one, keeping the moment the code was typed. A parent who
     * keeps using the portal is not asked for a new code every hour, but never for longer than
     * [OtpProperties.sessionMaxHours] after that code.
     * @return the new token, or null when [token] is invalid, expired or past the session limit.
     */
    fun refresh(token: String?): String? {
        val claims = validClaimsOrNull(token) ?: return null
        val email = emailOf(claims) ?: return null
        val authTime = authTimeOf(claims)
        val limit = authTime.plusSeconds(otpProperties.sessionMaxHours * SECONDS_PER_HOUR)
        return if (Instant.now().isBefore(limit)) sign(email, authTime) else null
    }

    private fun sign(verifiedEmail: String, authTime: Instant): String {
        val now = Instant.now()
        val claims = JWTClaimsSet.Builder()
            .subject(verifiedEmail)
            .issuer(ISSUER)
            .issueTime(Date.from(now))
            .claim(AUTH_TIME, authTime.epochSecond)
            .expirationTime(Date.from(now.plusSeconds(otpProperties.tokenTtlMinutes * SECONDS_PER_MINUTE)))
            .build()

        val signed = SignedJWT(JWSHeader(JWSAlgorithm.HS256), claims)
        signed.sign(MACSigner(secretBytes))
        return signed.serialize()
    }

    /**
     * Validates the token's signature, issuer and expiry.
     * @return the verified email (subject), or null if the token is missing/invalid/expired.
     */
    fun verifiedEmailOrNull(token: String?): String? = validClaimsOrNull(token)?.let(::emailOf)

    private fun validClaimsOrNull(token: String?): JWTClaimsSet? {
        if (token.isNullOrBlank()) return null
        return try {
            val signed = SignedJWT.parse(token)
            val claims = signed.jwtClaimsSet
            val expiry = claims.expirationTime?.toInstant()
            val valid = signed.verify(MACVerifier(secretBytes)) &&
                claims.issuer == ISSUER &&
                expiry != null &&
                !expiry.isBefore(Instant.now())
            if (valid) claims else null
        } catch (@Suppress("TooGenericExceptionCaught") e: Exception) {
            log.debug("Invalid parent verification token: {}", e.message)
            null
        }
    }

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
        private const val SECONDS_PER_MINUTE = 60L
        private const val SECONDS_PER_HOUR = 3600L
        private const val AUTH_TIME = "auth_time"
    }
}
