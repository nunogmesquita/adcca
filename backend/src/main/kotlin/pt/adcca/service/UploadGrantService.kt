package pt.adcca.service

import com.nimbusds.jose.JWSAlgorithm
import com.nimbusds.jose.JWSHeader
import com.nimbusds.jose.crypto.MACSigner
import com.nimbusds.jose.crypto.MACVerifier
import com.nimbusds.jwt.JWTClaimsSet
import com.nimbusds.jwt.SignedJWT
import java.time.Duration
import java.time.Instant
import java.util.Date
import java.util.UUID
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Service
import pt.adcca.config.OtpProperties

/**
 * Short-lived signed permission to upload documents for specific athletes/parents, handed out with
 * a parent-submitted enrollment. The public upload endpoints accept only entities listed in a
 * valid grant, so an anonymous caller cannot attach files to arbitrary records.
 *
 * Signed with the OTP secret but under its own issuer, so a parent verification token is never
 * accepted as a grant (or the other way round).
 */
@Service
class UploadGrantService(
    otpProperties: OtpProperties,
) {

    private val log = LoggerFactory.getLogger(UploadGrantService::class.java)
    private val secretBytes: ByteArray = otpProperties.jwtSecret.toByteArray(Charsets.UTF_8)

    fun issue(entityIds: Set<UUID>): String {
        val now = Instant.now()
        val claims = JWTClaimsSet.Builder()
            .issuer(ISSUER)
            .claim(ENTITIES_CLAIM, entityIds.map { it.toString() })
            .issueTime(Date.from(now))
            .expirationTime(Date.from(now.plus(TTL)))
            .build()
        val signed = SignedJWT(JWSHeader(JWSAlgorithm.HS256), claims)
        signed.sign(MACSigner(secretBytes))
        return signed.serialize()
    }

    /** The entities a valid, unexpired grant covers; null for anything else. */
    fun entityIdsOrNull(token: String?): Set<UUID>? {
        if (token.isNullOrBlank()) return null
        return try {
            val signed = SignedJWT.parse(token)
            val claims = signed.jwtClaimsSet
            val expiry = claims.expirationTime?.toInstant()
            val valid = signed.verify(MACVerifier(secretBytes)) &&
                claims.issuer == ISSUER &&
                expiry != null &&
                expiry.isAfter(Instant.now())
            if (!valid) return null
            claims.getStringListClaim(ENTITIES_CLAIM)?.map(UUID::fromString)?.toSet()
        } catch (@Suppress("TooGenericExceptionCaught") e: Exception) {
            log.debug("Invalid upload grant: {}", e.message)
            null
        }
    }

    companion object {
        /** Request header carrying the grant on public upload calls. */
        const val HEADER = "X-Upload-Grant"
        private const val ISSUER = "adcca-upload-grant"
        private const val ENTITIES_CLAIM = "entities"
        private val TTL: Duration = Duration.ofHours(2)
    }
}
