package pt.adcca.service

import java.time.Duration
import java.util.UUID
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

    private val tokens = SignedTokens(otpProperties.jwtSecret, ISSUER)

    fun issue(entityIds: Set<UUID>): String =
        tokens.issue(TTL) { claim(ENTITIES_CLAIM, entityIds.map { it.toString() }) }

    /** The entities a valid, unexpired grant covers; null for anything else. */
    fun entityIdsOrNull(token: String?): Set<UUID>? =
        tokens.claimsOrNull(token)?.getStringListClaim(ENTITIES_CLAIM)?.map(UUID::fromString)?.toSet()

    companion object {
        /** Request header carrying the grant on public upload calls. */
        const val HEADER = "X-Upload-Grant"
        private const val ISSUER = "adcca-upload-grant"
        private const val ENTITIES_CLAIM = "entities"
        private val TTL: Duration = Duration.ofHours(2)
    }
}
