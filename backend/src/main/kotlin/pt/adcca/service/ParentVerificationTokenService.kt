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
    fun issue(verifiedEmail: String): String {
        val now = Instant.now()
        val claims = JWTClaimsSet.Builder()
            .subject(verifiedEmail)
            .issuer(ISSUER)
            .issueTime(Date.from(now))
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
    fun verifiedEmailOrNull(token: String?): String? {
        if (token.isNullOrBlank()) return null
        return try {
            val signed = SignedJWT.parse(token)
            val claims = signed.jwtClaimsSet
            val expiry = claims.expirationTime?.toInstant()
            val valid = signed.verify(MACVerifier(secretBytes)) &&
                claims.issuer == ISSUER &&
                expiry != null &&
                !expiry.isBefore(Instant.now())
            if (valid) claims.subject?.trim()?.lowercase()?.ifBlank { null } else null
        } catch (@Suppress("TooGenericExceptionCaught") e: Exception) {
            log.debug("Invalid parent verification token: {}", e.message)
            null
        }
    }

    companion object {
        /** Request header carrying the token on gated parent self-service calls. */
        const val HEADER = "X-Parent-Verification"
        private const val ISSUER = "adcca-parent-verification"
        private const val SECONDS_PER_MINUTE = 60L
    }
}
