package pt.adcca.service

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.mockito.InjectMocks
import org.mockito.Mock
import org.mockito.junit.jupiter.MockitoExtension
import org.mockito.kotlin.any
import org.mockito.kotlin.argumentCaptor
import org.mockito.kotlin.eq
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import org.springframework.security.crypto.password.PasswordEncoder
import pt.adcca.config.OtpProperties
import pt.adcca.error.BadRequestException
import pt.adcca.error.TooManyRequestsException
import pt.adcca.model.OtpChallenge
import pt.adcca.repository.OtpChallengeRepository
import java.time.Instant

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

    private val props = OtpProperties(ttlMinutes = 10, maxAttempts = 5, requestIntervalSeconds = 60)

    private lateinit var service: OtpService

    @org.junit.jupiter.api.BeforeEach
    fun setUp() {
        service = OtpService(otpChallengeRepository, passwordEncoder, emailService, tokenService, props)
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
        whenever(otpChallengeRepository.findFirstByEmailAndConsumedFalseOrderByCreatedAtDesc("maria@test.com"))
            .thenReturn(c)
        whenever(passwordEncoder.matches("123456", "hashed")).thenReturn(true)
        whenever(otpChallengeRepository.save(any<OtpChallenge>())).thenAnswer { it.arguments[0] }
        whenever(tokenService.issue("maria@test.com")).thenReturn("the-token")

        val token = service.confirmCode("maria@test.com", "123456")

        assertEquals("the-token", token)
        assertEquals(true, c.consumed)
    }

    @Test
    fun `confirmCode increments attempts and throws on a wrong code`() {
        val c = challenge(hash = "hashed", attempts = 0)
        whenever(otpChallengeRepository.findFirstByEmailAndConsumedFalseOrderByCreatedAtDesc("maria@test.com"))
            .thenReturn(c)
        whenever(passwordEncoder.matches("000000", "hashed")).thenReturn(false)
        whenever(otpChallengeRepository.save(any<OtpChallenge>())).thenAnswer { it.arguments[0] }

        assertThrows(BadRequestException::class.java) {
            service.confirmCode("maria@test.com", "000000")
        }
        assertEquals(1, c.attempts)
    }

    @Test
    fun `confirmCode throws when no challenge exists`() {
        whenever(otpChallengeRepository.findFirstByEmailAndConsumedFalseOrderByCreatedAtDesc(any()))
            .thenReturn(null)

        assertThrows(BadRequestException::class.java) {
            service.confirmCode("maria@test.com", "123456")
        }
    }

    @Test
    fun `confirmCode throws when the challenge is expired`() {
        val c = challenge(expiresAt = Instant.now().minusSeconds(1))
        whenever(otpChallengeRepository.findFirstByEmailAndConsumedFalseOrderByCreatedAtDesc("maria@test.com"))
            .thenReturn(c)

        assertThrows(BadRequestException::class.java) {
            service.confirmCode("maria@test.com", "123456")
        }
    }

    @Test
    fun `confirmCode throws too-many-attempts once the cap is reached`() {
        val c = challenge(attempts = 5)
        whenever(otpChallengeRepository.findFirstByEmailAndConsumedFalseOrderByCreatedAtDesc("maria@test.com"))
            .thenReturn(c)

        assertThrows(TooManyRequestsException::class.java) {
            service.confirmCode("maria@test.com", "123456")
        }
    }
}
