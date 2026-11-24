package pt.adcca.service

import ch.qos.logback.classic.Logger
import ch.qos.logback.classic.spi.ILoggingEvent
import ch.qos.logback.core.read.ListAppender
import java.time.Instant
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.mockito.Mock
import org.mockito.junit.jupiter.MockitoExtension
import org.mockito.kotlin.any
import org.mockito.kotlin.argumentCaptor
import org.mockito.kotlin.doReturn
import org.mockito.kotlin.doThrow
import org.mockito.kotlin.eq
import org.mockito.kotlin.mock
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import org.springframework.core.env.Environment
import org.springframework.security.crypto.password.PasswordEncoder
import pt.adcca.config.OtpProperties
import pt.adcca.error.BadRequestException
import pt.adcca.error.TooManyRequestsException
import pt.adcca.model.OtpChallenge
import pt.adcca.repository.OtpChallengeRepository

@ExtendWith(MockitoExtension::class)
class OtpServiceTest {

    @Mock
    private lateinit var otpChallengeRepository: OtpChallengeRepository

    @Mock
    private lateinit var passwordEncoder: PasswordEncoder

    @Mock
    private lateinit var emailService: EmailService

    @Mock
    private lateinit var tokenService: ParentVerificationTokenService

    @Mock
    private lateinit var otpLockout: OtpLockout

    private val props = OtpProperties(ttlMinutes = 10, maxAttempts = 5, requestIntervalSeconds = 60)

    private lateinit var service: OtpService

    @org.junit.jupiter.api.BeforeEach
    fun setUp() {
        service = newService()
    }

    /** Builds a service with the given active profiles (none by default, i.e. not local). */
    private fun newService(vararg activeProfiles: String): OtpService {
        val environment = mock<Environment> {
            on { getActiveProfiles() } doReturn activeProfiles
        }
        return OtpService(otpChallengeRepository, passwordEncoder, emailService, tokenService, props, environment, otpLockout)
    }

    private fun attachListAppender(): ListAppender<ILoggingEvent> {
        val logger = org.slf4j.LoggerFactory.getLogger(OtpService::class.java) as Logger
        val appender = ListAppender<ILoggingEvent>()
        appender.start()
        logger.addAppender(appender)
        return appender
    }

    private fun detachListAppender(appender: ListAppender<ILoggingEvent>) {
        val logger = org.slf4j.LoggerFactory.getLogger(OtpService::class.java) as Logger
        logger.detachAppender(appender)
    }

    private fun challenge(
        email: String = "maria@test.com",
        hash: String = "hashed",
        expiresAt: Instant = Instant.now().plusSeconds(600),
        attempts: Int = 0,
    ): OtpChallenge {
        val c = OtpChallenge(email = email, codeHash = hash, expiresAt = expiresAt, attempts = attempts)
        c.createdAt = Instant.now()
        return c
    }

    // --- requestCode ---

    @Test
    fun `requestCode generates hashes stores and emails a code`() {
        whenever(otpChallengeRepository.findFirstByEmailAndConsumedFalseOrderByCreatedAtDesc("maria@test.com"))
            .thenReturn(null)
        whenever(passwordEncoder.encode(any())).thenReturn("hashed-code")
        whenever(otpChallengeRepository.save(any<OtpChallenge>())).thenAnswer { it.arguments[0] }

        service.requestCode("  Maria@Test.com ")

        verify(otpChallengeRepository).deleteByEmail("maria@test.com")
        val captor = argumentCaptor<OtpChallenge>()
        verify(otpChallengeRepository).save(captor.capture())
        assertEquals("maria@test.com", captor.firstValue.email)
        assertEquals("hashed-code", captor.firstValue.codeHash)
        verify(emailService).sendOtpVerification(eq("maria@test.com"), any(), eq(10L))
    }

    @Test
    fun `requestCode logs the plaintext code when the local profile is active`() {
        whenever(otpChallengeRepository.findFirstByEmailAndConsumedFalseOrderByCreatedAtDesc("maria@test.com"))
            .thenReturn(null)
        whenever(passwordEncoder.encode(any())).thenReturn("hashed-code")
        whenever(otpChallengeRepository.save(any<OtpChallenge>())).thenAnswer { it.arguments[0] }

        val appender = attachListAppender()
        try {
            newService("local").requestCode("maria@test.com")
        } finally {
            detachListAppender(appender)
        }

        val devLogs = appender.list.filter { it.formattedMessage.contains("[LOCAL DEV] OTP") }
        assertEquals(1, devLogs.size)
    }

    @Test
    fun `requestCode does not log the plaintext code when the local profile is inactive`() {
        whenever(otpChallengeRepository.findFirstByEmailAndConsumedFalseOrderByCreatedAtDesc("maria@test.com"))
            .thenReturn(null)
        whenever(passwordEncoder.encode(any())).thenReturn("hashed-code")
        whenever(otpChallengeRepository.save(any<OtpChallenge>())).thenAnswer { it.arguments[0] }

        val appender = attachListAppender()
        try {
            // Default service has no active profiles (not local).
            service.requestCode("maria@test.com")
        } finally {
            detachListAppender(appender)
        }

        val devLogs = appender.list.filter { it.formattedMessage.contains("[LOCAL DEV] OTP") }
        assertEquals(0, devLogs.size)
    }

    @Test
    fun `requestCode is throttled when a recent code exists`() {
        val recent = challenge().apply { createdAt = Instant.now() }
        whenever(otpChallengeRepository.findFirstByEmailAndConsumedFalseOrderByCreatedAtDesc("maria@test.com"))
            .thenReturn(recent)

        service.requestCode("maria@test.com")

        verify(otpChallengeRepository, never()).save(any<OtpChallenge>())
        verify(emailService, never()).sendOtpVerification(any(), any(), any())
    }

    // --- confirmCode ---

    @Test
    fun `confirmCode returns a token on a correct code and consumes the challenge`() {
        val c = challenge(hash = "hashed")
        whenever(otpChallengeRepository.findFirstForUpdateByEmailAndConsumedFalseOrderByCreatedAtDesc("maria@test.com"))
            .thenReturn(c)
        whenever(passwordEncoder.matches("123456", "hashed")).thenReturn(true)
        whenever(otpChallengeRepository.save(any<OtpChallenge>())).thenAnswer { it.arguments[0] }
        whenever(tokenService.issue("maria@test.com")).thenReturn("the-token")

        val token = service.confirmCode("maria@test.com", "123456")

        assertEquals("the-token", token)
        assertEquals(true, c.consumed)
        verify(otpLockout).reset("maria@test.com")
    }

    @Test
    fun `confirmCode increments attempts and throws on a wrong code`() {
        val c = challenge(hash = "hashed", attempts = 0)
        whenever(otpChallengeRepository.findFirstForUpdateByEmailAndConsumedFalseOrderByCreatedAtDesc("maria@test.com"))
            .thenReturn(c)
        whenever(passwordEncoder.matches("000000", "hashed")).thenReturn(false)
        whenever(otpChallengeRepository.save(any<OtpChallenge>())).thenAnswer { it.arguments[0] }

        assertThrows(BadRequestException::class.java) {
            service.confirmCode("maria@test.com", "000000")
        }
        assertEquals(1, c.attempts)
        verify(otpLockout).recordFailure("maria@test.com")
    }

    @Test
    fun `confirmCode throws when no challenge exists, without counting towards the lock`() {
        whenever(otpChallengeRepository.findFirstForUpdateByEmailAndConsumedFalseOrderByCreatedAtDesc(any()))
            .thenReturn(null)

        assertThrows(BadRequestException::class.java) {
            service.confirmCode("maria@test.com", "123456")
        }
        // Otherwise anyone could lock a parent out by typing their email ten times.
        verify(otpLockout, org.mockito.kotlin.never()).recordFailure(any())
    }

    @Test
    fun `confirmCode throws when the challenge is expired`() {
        val c = challenge(expiresAt = Instant.now().minusSeconds(1))
        whenever(otpChallengeRepository.findFirstForUpdateByEmailAndConsumedFalseOrderByCreatedAtDesc("maria@test.com"))
            .thenReturn(c)

        assertThrows(BadRequestException::class.java) {
            service.confirmCode("maria@test.com", "123456")
        }
    }

    @Test
    fun `confirmCode throws too-many-attempts once the cap is reached`() {
        val c = challenge(attempts = 5)
        whenever(otpChallengeRepository.findFirstForUpdateByEmailAndConsumedFalseOrderByCreatedAtDesc("maria@test.com"))
            .thenReturn(c)

        assertThrows(TooManyRequestsException::class.java) {
            service.confirmCode("maria@test.com", "123456")
        }
    }

    // --- lockout ---

    @Test
    fun `a locked email gets no new code`() {
        doThrow(TooManyRequestsException("locked", 60)).whenever(otpLockout).requireNotLocked("maria@test.com")

        assertThrows(TooManyRequestsException::class.java) { service.requestCode(" Maria@test.com") }

        verify(otpChallengeRepository, never()).save(any<OtpChallenge>())
        verify(emailService, never()).sendOtpVerification(any(), any(), any())
    }

    @Test
    fun `a locked email cannot confirm, even with the right code`() {
        doThrow(TooManyRequestsException("locked", 60)).whenever(otpLockout).requireNotLocked("maria@test.com")

        assertThrows(TooManyRequestsException::class.java) { service.confirmCode("maria@test.com", "123456") }

        verify(tokenService, never()).issue(any())
    }

    @Test
    fun `the wrong code that reaches the cap answers with the lock`() {
        val c = challenge(hash = "hashed")
        whenever(otpChallengeRepository.findFirstForUpdateByEmailAndConsumedFalseOrderByCreatedAtDesc("maria@test.com"))
            .thenReturn(c)
        whenever(passwordEncoder.matches("000000", "hashed")).thenReturn(false)
        whenever(otpChallengeRepository.save(any<OtpChallenge>())).thenAnswer { it.arguments[0] }
        doThrow(TooManyRequestsException("locked", 3600)).whenever(otpLockout).recordFailure("maria@test.com")

        assertThrows(TooManyRequestsException::class.java) { service.confirmCode("maria@test.com", "000000") }
    }
}
