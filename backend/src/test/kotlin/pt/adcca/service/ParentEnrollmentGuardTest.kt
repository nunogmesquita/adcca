package pt.adcca.service

import java.time.LocalDate
import java.util.Optional
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.mockito.InjectMocks
import org.mockito.Mock
import org.mockito.junit.jupiter.MockitoExtension
import org.mockito.kotlin.whenever
import pt.adcca.error.ForbiddenException
import pt.adcca.model.Athlete
import pt.adcca.model.Parent
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentRepository

@ExtendWith(MockitoExtension::class)
class ParentEnrollmentGuardTest {

    @InjectMocks
    private lateinit var guard: ParentEnrollmentGuard

    @Mock
    private lateinit var tokenService: ParentVerificationTokenService

    @Mock
    private lateinit var athleteRepository: AthleteRepository

    @Mock
    private lateinit var enrollmentRepository: EnrollmentRepository

    private fun athlete(parentEmail: String): Athlete {
        val parent = Parent(name = "Maria", email = parentEmail, relation = ParentRelation.MAE)
        parent.id = UUID.randomUUID()
        val a = Athlete(name = "Tomás", birthDate = LocalDate.of(2015, 1, 1), gender = Gender.M, parent = parent)
        a.id = UUID.randomUUID()
        return a
    }

    @Test
    fun `requireVerifiedEmail throws when token is invalid`() {
        whenever(tokenService.verifiedEmailOrNull("bad")).thenReturn(null)

        assertThrows(ForbiddenException::class.java) {
            guard.requireVerifiedEmail("bad")
        }
    }

    @Test
    fun `requireVerifiedEmail returns the email for a valid token`() {
        whenever(tokenService.verifiedEmailOrNull("good")).thenReturn("maria@test.com")

        assertEquals("maria@test.com", guard.requireVerifiedEmail("good"))
    }

    @Test
    fun `requireAthleteOwnership passes when the verified email owns the athlete`() {
        val a = athlete("maria@test.com")
        whenever(tokenService.verifiedEmailOrNull("good")).thenReturn("maria@test.com")
        whenever(athleteRepository.findById(a.id!!)).thenReturn(Optional.of(a))

        guard.requireAthleteOwnership("good", a.id!!) // no throw
    }

    @Test
    fun `requireAthleteOwnership rejects acting on another family's athlete`() {
        val a = athlete("other@test.com")
        whenever(tokenService.verifiedEmailOrNull("good")).thenReturn("maria@test.com")
        whenever(athleteRepository.findById(a.id!!)).thenReturn(Optional.of(a))

        assertThrows(ForbiddenException::class.java) {
            guard.requireAthleteOwnership("good", a.id!!)
        }
    }

    @Test
    fun `requireAthleteOwnership matches email case-insensitively`() {
        val a = athlete("Maria@Test.com")
        whenever(tokenService.verifiedEmailOrNull("good")).thenReturn("maria@test.com")
        whenever(athleteRepository.findById(a.id!!)).thenReturn(Optional.of(a))

        guard.requireAthleteOwnership("good", a.id!!) // no throw
    }
}
