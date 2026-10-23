package pt.adcca.service

import java.time.Clock
import java.time.Duration
import java.time.Instant
import java.time.format.DateTimeFormatter
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.stereotype.Service
import pt.adcca.config.BusinessTime
import pt.adcca.config.OtpProperties
import pt.adcca.config.SecurityEvent
import pt.adcca.config.SecurityEventLog
import pt.adcca.error.Messages
import pt.adcca.error.TooManyRequestsException
import pt.adcca.model.OtpFailure
import pt.adcca.repository.OtpFailureRepository

/**
 * Per-email cap on wrong verification codes. The per-challenge attempt counter resets whenever a new
 * code is requested; this one does not, so a code cannot be brute-forced by requesting fresh ones.
 * Once locked, the email can neither request nor confirm codes until the lock ends.
 *
 * Callers run inside the OTP service's transactions (the failure count must commit even though the
 * request then fails).
 */
@Service
class OtpLockout(
    private val otpFailureRepository: OtpFailureRepository,
    private val otpProperties: OtpProperties,
    private val clock: Clock,
) {

    @Autowired
    constructor(otpFailureRepository: OtpFailureRepository, otpProperties: OtpProperties) :
        this(otpFailureRepository, otpProperties, Clock.systemUTC())

    /** Throws 429 (with Retry-After) while [email] is locked. */
    fun requireNotLocked(email: String) {
        val lockedUntil = otpFailureRepository.findById(email).orElse(null)?.lockedUntil ?: return
        if (lockedUntil.isAfter(clock.instant())) {
            SecurityEventLog.warn(
                SecurityEvent.OTP_LOCKED,
                "{} tried while locked until {}",
                maskEmail(email),
                lockedUntil,
            )
            throw locked(lockedUntil)
        }
    }

    /** Counts a wrong code for [email]; the one that reaches the cap locks it and throws 429. */
    fun recordFailure(email: String) {
        val now = clock.instant()
        otpFailureRepository.insertIfAbsent(email, now)
        val record = otpFailureRepository.findForUpdate(email)
            ?: OtpFailure(email = email, windowStart = now)
        if (isStale(record, now)) {
            record.failures = 0
            record.windowStart = now
            record.lockedUntil = null
        }
        record.failures += 1
        if (record.failures >= otpProperties.maxFailures) {
            record.lockedUntil = now.plus(Duration.ofMinutes(otpProperties.lockoutMinutes))
            SecurityEventLog.warn(
                SecurityEvent.OTP_LOCKED,
                "{} locked after {} wrong codes",
                maskEmail(email),
                record.failures,
            )
        }
        otpFailureRepository.save(record)
        record.lockedUntil?.let { throw locked(it) }
    }

    /** A correct code clears the count. */
    fun reset(email: String) {
        otpFailureRepository.deleteById(email)
    }

    /** Purges rows whose window has passed and that hold no running lock. */
    fun purgeStale(): Int {
        val now = clock.instant()
        return otpFailureRepository.deleteStale(now.minus(failureWindow()), now)
    }

    private fun isStale(record: OtpFailure, now: Instant): Boolean =
        record.lockedUntil?.let { !it.isAfter(now) }
            ?: !record.windowStart.plus(failureWindow()).isAfter(now)

    private fun failureWindow(): Duration = Duration.ofMinutes(otpProperties.failureWindowMinutes)

    private fun locked(until: Instant): TooManyRequestsException {
        val remainingMillis = Duration.between(clock.instant(), until).toMillis()
        val retryAfterSeconds = maxOf(1, (remainingMillis + MILLIS_PER_SECOND - 1) / MILLIS_PER_SECOND)
        val localTime = LOCK_TIME_FORMAT.format(until.atZone(BusinessTime.ZONE_ID))
        return TooManyRequestsException(Messages.OTP_EMAIL_LOCKED.format(localTime), retryAfterSeconds)
    }

    private companion object {
        const val MILLIS_PER_SECOND = 1000L
        val LOCK_TIME_FORMAT: DateTimeFormatter = DateTimeFormatter.ofPattern("HH:mm")
    }
}
