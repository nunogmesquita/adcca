package pt.adcca.service

import java.util.Optional
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.junit.jupiter.api.extension.ExtendWith
import org.mockito.InjectMocks
import org.mockito.Mock
import org.mockito.Mockito
import org.mockito.junit.jupiter.MockitoExtension
import org.mockito.kotlin.any
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import pt.adcca.error.BadRequestException
import pt.adcca.error.NotFoundException
import pt.adcca.model.Coach
import pt.adcca.model.CoachKind
import pt.adcca.repository.CoachRepository

@ExtendWith(MockitoExtension::class)
class CoachAccountServiceTest {

    @Mock
    private lateinit var coachRepository: CoachRepository

    @Mock
    private lateinit var cognitoService: CognitoService

    @InjectMocks
    private lateinit var service: CoachAccountService

    private fun coach(
        email: String? = "rita@adcca.pt",
        given: String? = "Rita",
        family: String? = "Costa",
        sub: String? = null,
        kind: CoachKind = CoachKind.COACH,
        active: Boolean = true,
    ): Coach {
        val id = UUID.randomUUID()
        val coach = Coach(
            name = "Rita Costa",
            fullName = listOfNotNull(given, family).joinToString(" "),
            email = email,
            kind = kind,
            active = active,
        ).apply { this.id = id; cognitoSub = sub }
        // Not every test goes on to load the coach it builds.
        Mockito.lenient().`when`(coachRepository.findById(id)).thenReturn(Optional.of(coach))
        return coach
    }

    private fun saveReturnsArgument() {
        whenever(coachRepository.save(any<Coach>())).thenAnswer { it.arguments[0] }
    }

    // --- invite ---

    @Test
    fun `invite creates the login with the names, stores the sub and the time`() {
        val coach = coach()
        whenever(cognitoService.createCoachAccount("rita@adcca.pt", "Rita", "Costa"))
            .thenReturn(CoachCognitoAccount("sub-1", created = true))
        saveReturnsArgument()

        val result = service.invite(coach.id!!)

        assertEquals("sub-1", result.cognitoSub)
        assertNotNull(result.invitedAt)
    }

    @Test
    fun `invite refuses staff, an inactive coach and one who already has a login`() {
        assertThrows<BadRequestException> { service.invite(coach(kind = CoachKind.STAFF).id!!) }
        assertThrows<BadRequestException> { service.invite(coach(active = false).id!!) }
        assertThrows<BadRequestException> { service.invite(coach(sub = "exists").id!!) }
        verify(cognitoService, never()).createCoachAccount(any(), any(), any())
    }

    @Test
    fun `invite needs an email and both names, and says so before calling Cognito`() {
        assertThrows<BadRequestException> { service.invite(coach(email = null).id!!) }
        assertThrows<BadRequestException> { service.invite(coach(email = "  ").id!!) }
        val noFamily = assertThrows<BadRequestException> { service.invite(coach(family = null).id!!) }
        assertTrue(noFamily.message!!.contains("apelido"))
        assertThrows<BadRequestException> { service.invite(coach(given = " ").id!!) }
        verify(cognitoService, never()).createCoachAccount(any(), any(), any())
    }

    @Test
    fun `invite deletes the account it just created when saving fails`() {
        val coach = coach()
        whenever(cognitoService.createCoachAccount("rita@adcca.pt", "Rita", "Costa"))
            .thenReturn(CoachCognitoAccount("sub-1", created = true))
        whenever(coachRepository.save(any<Coach>())).thenThrow(IllegalStateException("db down"))

        assertThrows<IllegalStateException> { service.invite(coach.id!!) }

        verify(cognitoService).deleteUser("rita@adcca.pt")
    }

    @Test
    fun `invite does not delete an account that existed before the invite`() {
        val coach = coach()
        whenever(cognitoService.createCoachAccount("rita@adcca.pt", "Rita", "Costa"))
            .thenReturn(CoachCognitoAccount("sub-1", created = false))
        whenever(coachRepository.save(any<Coach>())).thenThrow(IllegalStateException("db down"))

        assertThrows<IllegalStateException> { service.invite(coach.id!!) }

        verify(cognitoService, never()).deleteUser(any())
    }

    @Test
    fun `invite of an unknown coach is not found`() {
        val id = UUID.randomUUID()
        whenever(coachRepository.findById(id)).thenReturn(Optional.empty())

        assertThrows<NotFoundException> { service.invite(id) }
    }

    // --- resend ---

    @Test
    fun `resend sends a new invitation while the password is still temporary`() {
        val coach = coach(sub = "sub-1")
        whenever(cognitoService.isInvitationPending("rita@adcca.pt")).thenReturn(true)
        saveReturnsArgument()

        val result = service.resendInvite(coach.id!!)

        verify(cognitoService).resendCoachInvitation("rita@adcca.pt", "Rita", "Costa")
        assertNotNull(result.invitedAt)
    }

    @Test
    fun `resend refuses a coach who already set a password, has no login or is inactive`() {
        val signedIn = coach(sub = "sub-1")
        whenever(cognitoService.isInvitationPending("rita@adcca.pt")).thenReturn(false)

        assertThrows<BadRequestException> { service.resendInvite(signedIn.id!!) }
        assertThrows<BadRequestException> { service.resendInvite(coach(sub = null).id!!) }
        assertThrows<BadRequestException> { service.resendInvite(coach(sub = "s", active = false).id!!) }
        verify(cognitoService, never()).resendCoachInvitation(any(), any(), any())
    }

    // --- deactivate / reactivate ---

    @Test
    fun `deactivate takes the coach role away, keeps the login id and marks the coach inactive`() {
        val coach = coach(sub = "sub-1")
        whenever(cognitoService.getUser("rita@adcca.pt"))
            .thenReturn(CognitoUser("rita@adcca.pt", "Rita", "sub-1", setOf("COACH"), AccountStatus.ACTIVE, null))
        saveReturnsArgument()

        val result = service.deactivate(coach.id!!)

        verify(cognitoService).removeFromGroup("rita@adcca.pt", "COACH")
        verify(cognitoService).disableUser("rita@adcca.pt")
        assertEquals(false, result.active)
        assertEquals("sub-1", result.cognitoSub)
    }

    @Test
    fun `deactivate leaves a coach who is also an admin able to sign in as admin`() {
        val coach = coach(sub = "sub-1")
        whenever(cognitoService.getUser("rita@adcca.pt"))
            .thenReturn(CognitoUser("rita@adcca.pt", "Rita", "sub-1", setOf("COACH", "ADMIN"), AccountStatus.ACTIVE, null))
        saveReturnsArgument()

        service.deactivate(coach.id!!)

        verify(cognitoService).removeFromGroup("rita@adcca.pt", "COACH")
        verify(cognitoService, never()).disableUser(any())
    }

    @Test
    fun `deactivate a coach with no login only changes the record`() {
        val coach = coach(sub = null)
        saveReturnsArgument()

        val result = service.deactivate(coach.id!!)

        assertEquals(false, result.active)
        verify(cognitoService, never()).removeFromGroup(any(), any())
    }

    @Test
    fun `deactivate restores the login when saving fails`() {
        val coach = coach(sub = "sub-1")
        whenever(cognitoService.getUser("rita@adcca.pt"))
            .thenReturn(CognitoUser("rita@adcca.pt", "Rita", "sub-1", setOf("COACH"), AccountStatus.ACTIVE, null))
        whenever(coachRepository.save(any<Coach>())).thenThrow(IllegalStateException("db down"))

        assertThrows<IllegalStateException> { service.deactivate(coach.id!!) }

        verify(cognitoService).enableUser("rita@adcca.pt")
        verify(cognitoService).addToGroup("rita@adcca.pt", "COACH")
    }

    @Test
    fun `reactivate turns the login back on and marks the coach active`() {
        val coach = coach(sub = "sub-1", active = false)
        saveReturnsArgument()

        val result = service.reactivate(coach.id!!)

        verify(cognitoService).enableUser("rita@adcca.pt")
        verify(cognitoService).addToGroup("rita@adcca.pt", "COACH")
        assertEquals(true, result.active)
    }

    // --- email and deletion ---

    @Test
    fun `an email change reaches Cognito for a coach with a login`() {
        val coach = coach(sub = "sub-1")

        service.onEmailChanged(coach, "novo@adcca.pt")

        verify(cognitoService).updateUserEmail("rita@adcca.pt", "novo@adcca.pt")
    }

    @Test
    fun `an email change that only differs in case or has no login is not sent`() {
        service.onEmailChanged(coach(sub = "sub-1"), "RITA@adcca.pt")
        service.onEmailChanged(coach(sub = null), "novo@adcca.pt")

        verify(cognitoService, never()).updateUserEmail(any(), any())
    }

    @Test
    fun `a coach with a login cannot be left without an email`() {
        val coach = coach(sub = "sub-1")

        assertThrows<BadRequestException> { service.onEmailChanged(coach, null) }
        assertThrows<BadRequestException> { service.onEmailChanged(coach, "  ") }
    }

    @Test
    fun `deleting releases the login of a coach who has one`() {
        val withLogin = coach(sub = "sub-1")
        whenever(cognitoService.getUser("rita@adcca.pt"))
            .thenReturn(CognitoUser("rita@adcca.pt", "Rita", "sub-1", setOf("COACH"), AccountStatus.ACTIVE, null))

        service.releaseForDeletion(withLogin)
        service.releaseForDeletion(coach(sub = null))

        verify(cognitoService).removeFromGroup("rita@adcca.pt", "COACH")
        verify(cognitoService).disableUser("rita@adcca.pt")
    }

    @Test
    fun `Should release the login and forget the account when a coach becomes staff`() {
        val withLogin = coach(sub = "sub-1").apply {
            invitedAt = java.time.Instant.now()
            activatedAt = java.time.Instant.now()
        }
        whenever(cognitoService.getUser("rita@adcca.pt"))
            .thenReturn(CognitoUser("rita@adcca.pt", "Rita", "sub-1", setOf("COACH"), AccountStatus.ACTIVE, null))

        service.releaseForStaff(withLogin)

        verify(cognitoService).removeFromGroup("rita@adcca.pt", "COACH")
        verify(cognitoService).disableUser("rita@adcca.pt")
        assertEquals(null, withLogin.cognitoSub)
        assertEquals(null, withLogin.invitedAt)
        assertEquals(null, withLogin.activatedAt)
    }
}
