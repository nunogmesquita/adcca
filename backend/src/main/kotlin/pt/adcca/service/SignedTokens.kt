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
import org.slf4j.LoggerFactory

/**
 * Short-lived tokens (HS256) we sign ourselves and later get back from a parent's browser. Each kind
 * has its own [issuer], so one is never accepted as another even though they share the [secret].
 */
internal class SignedTokens(secret: String, private val issuer: String) {

    private val log = LoggerFactory.getLogger(SignedTokens::class.java)
    private val secretBytes: ByteArray = secret.toByteArray(Charsets.UTF_8)

    /** A token valid for [ttl] from now that carries what [claims] sets. */
    fun issue(ttl: Duration, claims: JWTClaimsSet.Builder.() -> Unit): String {
        val now = Instant.now()
        val body = JWTClaimsSet.Builder()
            .apply(claims)
            .issuer(issuer)
            .issueTime(Date.from(now))
            .expirationTime(Date.from(now.plus(ttl)))
            .build()
        val signed = SignedJWT(JWSHeader(JWSAlgorithm.HS256), body)
        signed.sign(MACSigner(secretBytes))
        return signed.serialize()
    }

    /** What [token] carries, once its signature, issuer and expiry check out; null for anything else. */
    fun claimsOrNull(token: String?): JWTClaimsSet? {
        if (token.isNullOrBlank()) return null
        return try {
            val signed = SignedJWT.parse(token)
            val claims = signed.jwtClaimsSet
            val valid = signed.verify(MACVerifier(secretBytes)) &&
                claims.issuer == issuer &&
                claims.expirationTime?.toInstant()?.isAfter(Instant.now()) == true
            if (valid) claims else null
        } catch (@Suppress("TooGenericExceptionCaught") e: Exception) {
            log.debug("Invalid {} token: {}", issuer, e.message)
            null
        }
    }
}
