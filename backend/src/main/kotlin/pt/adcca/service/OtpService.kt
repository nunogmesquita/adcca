package pt.adcca.service

import java.security.SecureRandom
import java.time.Instant
import org.slf4j.LoggerFactory
import org.springframework.core.env.Environment
import org.springframework.security.crypto.password.PasswordEncoder
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.config.OtpProperties
import pt.adcca.config.SecurityEvent
import pt.adcca.config.SecurityEventLog
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.TooManyRequestsException
import pt.adcca.model.OtpChallenge
import pt.adcca.repository.OtpChallengeRepository

/**
 * Email one-time-code verification for parent self-service.
 *
 * requestCode: generates a code, stores only its hash, emails it, rate-limited per email.
 * confirmCode: validates the code (expiry + attempt cap), consumes the challenge, and returns a
 * short-lived verification token the client sends on gated calls.
 * Wrong codes also count per email across codes ([OtpLockout]); too many lock the email for both.
 *
 * To avoid email enumeration the request flow NEVER reveals whether an email is known; the caller
 * (controller) always returns 204, unless the email is locked, which can happen to any email.
 */
@Service
class OtpService(
    private val otpChallengeRepository: OtpChallengeRepository,
    private val passwordEncoder: PasswordEncoder,
    private val emailService: EmailService,
    private val tokenService: ParentVerificationTokenService,
    private val otpProperties: OtpProperties,
    private val environment: Environment,
    private val otpLockout: OtpLockout,
) {

    private val log = LoggerFactory.getLogger(OtpService::class.java)
    private val random = SecureRandom()

    /**
     * True only when the `local` Spring profile is active. Used to surface the generated OTP code in
     * the application log so the email-OTP flow can be exercised on localhost without a real mailbox.
     * Never true under `prod`, so codes are never logged in production.
     */
    private val isLocalProfile: Boolean = environment.activeProfiles.contains(LOCAL_PROFILE)

    /**
     * Generates and emails a fresh code for [rawEmail]. Rate-limited: if a code was issued within
     * the configured interval, this is a silent no-op (no new code, no resend). Replaces any prior
     * challenge for the email so only the latest code is valid.
     */
    @Transactional
    fun requestCode(rawEmail: String) {
        val email = normalize(rawEmail)
        if (email.isBlank()) return
        otpLockout.requireNotLocked(email)

        val existing = otpChallengeRepository.findFirstByEmailAndConsumedFalseOrderByCreatedAtDesc(email)
        val now = Instant.now()
        if (existing != null) {
            val issuedAt = existing.createdAt ?: Instant.EPOCH
            val secondsSince = now.epochSecond - issuedAt.epochSecond
            if (secondsSince < otpProperties.requestIntervalSeconds) {
                log.debug("OTP request throttled for {} ({}s since last)", email, secondsSince)
                return
            }
        }

        // Only the latest code should ever be valid.
        otpChallengeRepository.deleteByEmail(email)

        val code = generateCode()
        val codeHash: String = requireNotNull(passwordEncoder.encode(code)) { "Encoded hash must not be null" }
        val challenge = OtpChallenge(
            email = email,
            codeHash = codeHash,
            expiresAt = now.plusSeconds(otpProperties.ttlMinutes * SECONDS_PER_MINUTE),
        )
        otpChallengeRepository.save(challenge)

        // Local-only: emailing is disabled on localhost, so surface the plaintext code in the log to
        // allow end-to-end testing of the OTP flow. Guarded on the `local` profile — never prod.
        if (isLocalProfile) {
            log.info("[LOCAL DEV] OTP for {} = {} (valid {} min)", email, code, otpProperties.ttlMinutes)
        }

        emailService.sendOtpVerification(email, code, otpProperties.ttlMinutes)
    }

    /**
     * Validates [rawCode] for [rawEmail]. On success consumes the challenge and returns a
     * verification token. Throws on invalid/expired code or too many attempts.
     */
    // A wrong code throws, but the incremented attempt counter must still be committed, otherwise
    // the cap never triggers. Hence noRollbackFor on the two exceptions this method raises.
    @Transactional(noRollbackFor = [BadRequestException::class, TooManyRequestsException::class])
    fun confirmCode(rawEmail: String, rawCode: String): String {
        val email = normalize(rawEmail)
        otpLockout.requireNotLocked(email)
        // No code was ever sent: nothing to guess, so it must not count towards locking the email,
        // or anyone could lock a parent out by typing their address.
        val challenge = otpChallengeRepository.findFirstForUpdateByEmailAndConsumedFalseOrderByCreatedAtDesc(email)
            ?: throw BadRequestException(Messages.OTP_INVALID_OR_EXPIRED)

        if (challenge.expiresAt.isBefore(Instant.now())) {
            rejectCode(email)
        }
        if (challenge.attempts >= otpProperties.maxAttempts) {
            throw TooManyRequestsException(Messages.OTP_TOO_MANY_ATTEMPTS)
        }

        if (!passwordEncoder.matches(rawCode.trim(), challenge.codeHash)) {
            challenge.attempts += 1
            otpChallengeRepository.save(challenge)
            rejectCode(email)
        }

        challenge.consumed = true
        otpChallengeRepository.save(challenge)
        otpLockout.reset(email)

        return tokenService.issue(email)
    }

    private fun normalize(email: String): String = email.trim().lowercase()

    /** Counts the wrong code against the email (which may lock it, a 429) and rejects it. */
    private fun rejectCode(email: String): Nothing {
        SecurityEventLog.warn(SecurityEvent.OTP_WRONG_CODE, "wrong or expired code for {}", maskEmail(email))
        otpLockout.recordFailure(email)
        throw BadRequestException(Messages.OTP_INVALID_OR_EXPIRED)
    }

    private fun generateCode(): String {
        val bound = TEN.pow(otpProperties.codeLength)
        val value = random.nextInt(bound)
        return value.toString().padStart(otpProperties.codeLength, '0')
    }

    private fun Int.pow(exp: Int): Int {
        var result = 1
        repeat(exp) { result *= this }
        return result
    }

    private companion object {
        const val SECONDS_PER_MINUTE = 60L
        const val TEN = 10
        const val LOCAL_PROFILE = "local"
    }
}
