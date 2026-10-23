package pt.adcca.service

import java.time.Clock
import java.time.Instant
import java.time.ZoneOffset
import java.util.Optional
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertDoesNotThrow
import org.mockito.kotlin.any
import org.mockito.kotlin.mock
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import pt.adcca.config.OtpProperties
import pt.adcca.error.Messages
import pt.adcca.error.TooManyRequestsException
import pt.adcca.model.OtpFailure
import pt.adcca.repository.OtpFailureRepository

class OtpLockoutTest {

    private val repository = mock<OtpFailureRepository>()

    // 13:00 UTC in October is 14:00 in Lisbon (WEST, UTC+1).
    private val now = Instant.parse("2026-10-23T13:00:00Z")
    private val lockout = OtpLockout(
        repository,
        OtpProperties(maxFailures = 10, failureWindowMinutes = 60, lockoutMinutes = 60),
        Clock.fixed(now, ZoneOffset.UTC),
    )

    private fun stored(failures: Int, windowStart: Instant = now.minusSeconds(300), lockedUntil: Instant? = null) =
        OtpFailure(email = EMAIL, failures = failures, windowStart = windowStart, lockedUntil = lockedUntil)
            .also {
                whenever(repository.findForUpdate(EMAIL)).thenReturn(it)
                whenever(repository.findById(EMAIL)).thenReturn(Optional.of(it))
            }

    @Test
    fun `wrong codes below the cap are only counted`() {
        val record = stored(failures = 8)

        assertDoesNotThrow { lockout.recordFailure(EMAIL) }

        assertEquals(9, record.failures)
        assertNull(record.lockedUntil)
        verify(repository).insertIfAbsent(EMAIL, now)
        verify(repository).save(record)
    }

    @Test
    fun `the tenth wrong code locks the email for an hour, in Lisbon time`() {
        val record = stored(failures = 9)

        val error = assertThrows(TooManyRequestsException::class.java) { lockout.recordFailure(EMAIL) }

        assertEquals(now.plusSeconds(3600), record.lockedUntil)
        assertEquals(3600L, error.retryAfterSeconds)
        assertEquals(Messages.OTP_EMAIL_LOCKED.format("15:00"), error.message)
    }

    @Test
    fun `failures outside the window are forgotten`() {
        val record = stored(failures = 9, windowStart = now.minusSeconds(3601))

        assertDoesNotThrow { lockout.recordFailure(EMAIL) }

        assertEquals(1, record.failures)
        assertEquals(now, record.windowStart)
    }

    @Test
    fun `an ended lock starts a fresh count`() {
        val record = stored(failures = 10, windowStart = now.minusSeconds(4000), lockedUntil = now.minusSeconds(1))

        assertDoesNotThrow { lockout.recordFailure(EMAIL) }

        assertEquals(1, record.failures)
        assertNull(record.lockedUntil)
    }

    @Test
    fun `a running lock refuses with the remaining time`() {
        stored(failures = 10, lockedUntil = now.plusSeconds(90))

        val error = assertThrows(TooManyRequestsException::class.java) { lockout.requireNotLocked(EMAIL) }

        assertEquals(90L, error.retryAfterSeconds)
        assertEquals(Messages.OTP_EMAIL_LOCKED.format("14:01"), error.message)
    }

    @Test
    fun `an ended lock or no record lets the email through`() {
        whenever(repository.findById(any())).thenReturn(Optional.empty())
        assertDoesNotThrow { lockout.requireNotLocked("nobody@test.com") }

        stored(failures = 10, lockedUntil = now)
        assertDoesNotThrow { lockout.requireNotLocked(EMAIL) }
    }

    @Test
    fun `a correct code clears the count`() {
        lockout.reset(EMAIL)

        verify(repository).deleteById(EMAIL)
    }

    private companion object {
        const val EMAIL = "maria@test.com"
    }
}
