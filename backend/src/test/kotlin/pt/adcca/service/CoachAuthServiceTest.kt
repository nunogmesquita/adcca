package pt.adcca.service

import java.time.Instant
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.junit.jupiter.api.extension.ExtendWith
import org.mockito.Mock
import org.mockito.junit.jupiter.MockitoExtension
import org.mockito.kotlin.verifyNoInteractions
import org.mockito.kotlin.whenever
import org.springframework.security.oauth2.jwt.Jwt
import pt.adcca.error.ForbiddenException
import pt.adcca.error.NotFoundException
import pt.adcca.error.UnauthorizedException
import pt.adcca.model.Coach
import pt.adcca.repository.CoachRepository

@ExtendWith(MockitoExtension::class)
class CoachAuthServiceTest {

    @Mock
    private lateinit var coachRepository: CoachRepository

    private fun createService(cognitoEnabled: Boolean = true) =
        CoachAuthService(coachRepository, cognitoEnabled)

    private fun createCoach(name: String, cognitoSub: String? = null): Coach {
        val coach = Coach(name = name)
        coach.cognitoSub = cognitoSub
        return coach
    }

    private fun createJwt(sub: String): Jwt {
        return Jwt.withTokenValue("token")
            .header("alg", "RS256")
            .subject(sub)
            .issuedAt(Instant.now())
            .expiresAt(Instant.now().plusSeconds(3600))
            .build()
    }

    @Test
    fun `findCoach is null for an account that is not a coach`() {
        val service = createService(cognitoEnabled = true)
        whenever(coachRepository.findByCognitoSub("admin-sub")).thenReturn(null)

        assertEquals(null, service.findCoach(createJwt("admin-sub")))
    }

    @Test
    fun `Should resolve coach from JWT sub claim`() {
        val service = createService(cognitoEnabled = true)
        val coach = createCoach("Ricardo", "sub-123")
        whenever(coachRepository.findByCognitoSub("sub-123")).thenReturn(coach)

        val jwt = createJwt("sub-123")
        val result = service.resolveCoach(jwt)

        assertEquals("Ricardo", result.name)
    }

    @Test
    fun `a deactivated coach is refused even with a token that has not expired`() {
        val service = createService(cognitoEnabled = true)
        val coach = createCoach("Ricardo", "sub-off").apply { active = false }
        whenever(coachRepository.findByCognitoSub("sub-off")).thenReturn(coach)

        val ex = assertThrows<ForbiddenException> { service.resolveCoach(createJwt("sub-off")) }

        assertEquals(CoachAuthService.COACH_INACTIVE, ex.code)
    }

    @Test
    fun `Should refuse with NOT_A_COACH when the account is not linked to a coach`() {
        val service = createService(cognitoEnabled = true)
        whenever(coachRepository.findByCognitoSub("unknown-sub")).thenReturn(null)

        val jwt = createJwt("unknown-sub")
        val ex = assertThrows<ForbiddenException> {
            service.resolveCoach(jwt)
        }
        assertEquals(CoachAuthService.NOT_A_COACH, ex.code)
    }

    @Test
    fun `Should fallback to first coach with cognitoSub when cognito disabled`() {
        val service = createService(cognitoEnabled = false)
        val coach1 = createCoach("Bruno", null)
        val coach2 = createCoach("Ricardo", "sub-dev")
        whenever(coachRepository.findAll()).thenReturn(listOf(coach1, coach2))

        val result = service.resolveCoach(null)

        assertEquals("Ricardo", result.name)
    }

    @Test
    fun `Should fallback to first coach when cognito disabled and no coach has sub`() {
        val service = createService(cognitoEnabled = false)
        val coach = createCoach("Bruno", null)
        whenever(coachRepository.findAll()).thenReturn(listOf(coach))

        val result = service.resolveCoach(null)

        assertEquals("Bruno", result.name)
    }

    @Test
    fun `Should throw when no coaches exist in fallback mode`() {
        val service = createService(cognitoEnabled = false)
        whenever(coachRepository.findAll()).thenReturn(emptyList())

        assertThrows<NotFoundException> {
            service.resolveCoach(null)
        }
    }

    @Test
    fun `Should be unauthorized without a token when cognito is enabled, never another coach`() {
        val service = createService(cognitoEnabled = true)

        assertThrows<UnauthorizedException> {
            service.resolveCoach(null)
        }
        verifyNoInteractions(coachRepository)
    }
}
