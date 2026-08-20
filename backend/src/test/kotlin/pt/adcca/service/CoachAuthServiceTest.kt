package pt.adcca.service

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.junit.jupiter.api.extension.ExtendWith
import org.mockito.junit.jupiter.MockitoExtension
import org.mockito.kotlin.whenever
import org.mockito.Mock
import org.springframework.security.oauth2.jwt.Jwt
import pt.adcca.error.NotFoundException
import pt.adcca.model.Coach
import pt.adcca.repository.CoachRepository
import java.time.Instant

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
    fun `Should resolve coach from JWT sub claim`() {
        val service = createService(cognitoEnabled = true)
        val coach = createCoach("Ricardo", "sub-123")
        whenever(coachRepository.findByCognitoSub("sub-123")).thenReturn(coach)

        val jwt = createJwt("sub-123")
        val result = service.resolveCoach(jwt)

        assertEquals("Ricardo", result.name)
    }

    @Test
    fun `Should throw when no coach found for JWT sub`() {
        val service = createService(cognitoEnabled = true)
        whenever(coachRepository.findByCognitoSub("unknown-sub")).thenReturn(null)

        val jwt = createJwt("unknown-sub")
        assertThrows<NotFoundException> {
            service.resolveCoach(jwt)
        }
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
    fun `Should use fallback when jwt is null even if cognito enabled`() {
        val service = createService(cognitoEnabled = true)
        val coach = createCoach("Sofia", "sub-x")
        whenever(coachRepository.findAll()).thenReturn(listOf(coach))

        // jwt=null triggers fallback path (!cognitoEnabled || jwt == null)
        val result = service.resolveCoach(null)
        assertEquals("Sofia", result.name)
    }
}
