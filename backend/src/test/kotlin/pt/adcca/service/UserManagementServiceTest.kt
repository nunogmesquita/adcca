package pt.adcca.service

import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.junit.jupiter.api.extension.ExtendWith
import org.mockito.Mock
import org.mockito.junit.jupiter.MockitoExtension
import org.mockito.kotlin.any
import org.mockito.kotlin.inOrder
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Coach
import pt.adcca.repository.CoachRepository

@ExtendWith(MockitoExtension::class)
class UserManagementServiceTest {

    @Mock
    private lateinit var cognitoService: CognitoService

    @Mock
    private lateinit var coachRepository: CoachRepository

    private lateinit var service: UserManagementService

    private val actor = "me@adcca.pt"

    @BeforeEach
    fun setUp() {
        service = UserManagementService(cognitoService, coachRepository)
    }

    private fun user(
        email: String,
        vararg groups: String,
        status: AccountStatus = AccountStatus.ACTIVE,
        sub: String? = "sub-$email",
    ) = CognitoUser(
        email = email,
        name = null,
        sub = sub,
        groups = groups.toSet(),
        status = status,
        createdAt = null,
    )

    // --- listUsers ---

    @Test
    fun `listUsers links coach accounts to their coach record`() {
        // Given
        val coachId = UUID.randomUUID()
        val coachUser = user("coach@adcca.pt", COACH_GROUP)
        whenever(cognitoService.listUsers()).thenReturn(listOf(user(actor, ADMIN_GROUP), coachUser))
        whenever(coachRepository.findByCognitoSubIn(any()))
            .thenReturn(listOf(Coach(name = "Coach").apply { id = coachId; cognitoSub = coachUser.sub }))

        // When
        val result = service.listUsers()

        // Then
        assertEquals(listOf(null, coachId.toString()), result.map { it.coachId })
    }

    // --- revokeAdmin ---

    @Test
    fun `revokeAdmin removes the role and disables an account left with no role`() {
        // Given
        val target = user("other@adcca.pt", ADMIN_GROUP)
        whenever(cognitoService.getUser(target.email)).thenReturn(target)
        whenever(cognitoService.listUsers()).thenReturn(listOf(user(actor, ADMIN_GROUP), target))

        // When
        service.revokeAdmin(target.email, actor)

        // Then
        verify(cognitoService).removeFromGroup(target.email, ADMIN_GROUP)
        verify(cognitoService).disableUser(target.email)
    }

    @Test
    fun `revokeAdmin keeps a coach's account enabled`() {
        // Given
        val target = user("coach@adcca.pt", ADMIN_GROUP, COACH_GROUP)
        whenever(cognitoService.getUser(target.email)).thenReturn(target)
        whenever(cognitoService.listUsers()).thenReturn(listOf(user(actor, ADMIN_GROUP), target))

        // When
        service.revokeAdmin(target.email, actor)

        // Then
        verify(cognitoService).removeFromGroup(target.email, ADMIN_GROUP)
        verify(cognitoService, never()).disableUser(any())
    }

    @Test
    fun `revokeAdmin refuses to remove the actor's own role`() {
        // Given
        whenever(cognitoService.getUser(actor)).thenReturn(user(actor, ADMIN_GROUP))

        // When / Then
        val ex = assertThrows<BadRequestException> { service.revokeAdmin(actor, "  ME@adcca.pt ") }
        assertEquals(Messages.USER_CANNOT_CHANGE_SELF, ex.message)
        verify(cognitoService, never()).removeFromGroup(any(), any())
    }

    @Test
    fun `revokeAdmin refuses to remove the last active admin`() {
        // Given: the only other admin is disabled; no actor (local profile)
        val target = user("only@adcca.pt", ADMIN_GROUP)
        whenever(cognitoService.getUser(target.email)).thenReturn(target)
        whenever(cognitoService.listUsers())
            .thenReturn(listOf(target, user("gone@adcca.pt", ADMIN_GROUP, status = AccountStatus.DISABLED)))

        // When / Then
        val ex = assertThrows<BadRequestException> { service.revokeAdmin(target.email, null) }
        assertEquals(Messages.USER_LAST_ADMIN, ex.message)
        verify(cognitoService, never()).removeFromGroup(any(), any())
    }

    @Test
    fun `revokeAdmin rejects a user who isn't an admin`() {
        // Given
        val target = user("coach@adcca.pt", COACH_GROUP)
        whenever(cognitoService.getUser(target.email)).thenReturn(target)

        // When / Then
        val ex = assertThrows<BadRequestException> { service.revokeAdmin(target.email, actor) }
        assertEquals(Messages.USER_NOT_ADMIN, ex.message)
    }

    @Test
    fun `revokeAdmin reports an unknown user as not found`() {
        // Given
        whenever(cognitoService.getUser("ghost@adcca.pt")).thenReturn(null)

        // When / Then
        assertThrows<NotFoundException> { service.revokeAdmin("ghost@adcca.pt", actor) }
    }

    // --- grantAdmin ---

    @Test
    fun `grantAdmin adds the role and re-enables a disabled account`() {
        // Given
        val target = user("old@adcca.pt", status = AccountStatus.DISABLED)
        whenever(cognitoService.getUser(target.email)).thenReturn(target)

        // When
        service.grantAdmin(target.email, actor)

        // Then
        verify(cognitoService).addToGroup(target.email, ADMIN_GROUP)
        verify(cognitoService).enableUser(target.email)
    }

    // --- disableUser / enableUser ---

    @Test
    fun `disableUser refuses coach accounts`() {
        // Given
        val target = user("coach@adcca.pt", COACH_GROUP)
        whenever(cognitoService.getUser(target.email)).thenReturn(target)

        // When / Then
        val ex = assertThrows<BadRequestException> { service.disableUser(target.email, actor) }
        assertEquals(Messages.USER_IS_COACH, ex.message)
        verify(cognitoService, never()).disableUser(any())
    }

    @Test
    fun `disableUser refuses to disable the actor`() {
        // Given
        whenever(cognitoService.getUser(actor)).thenReturn(user(actor, ADMIN_GROUP))

        // When / Then
        assertThrows<BadRequestException> { service.disableUser(actor, actor) }
        verify(cognitoService, never()).disableUser(any())
    }

    @Test
    fun `disableUser disables another admin while one remains`() {
        // Given
        val target = user("other@adcca.pt", ADMIN_GROUP)
        whenever(cognitoService.getUser(target.email)).thenReturn(target)
        whenever(cognitoService.listUsers()).thenReturn(listOf(user(actor, ADMIN_GROUP), target))

        // When
        service.disableUser(target.email, actor)

        // Then
        verify(cognitoService).disableUser(target.email)
    }

    @Test
    fun `enableUser refuses coach accounts`() {
        // Given
        val target = user("coach@adcca.pt", COACH_GROUP, status = AccountStatus.DISABLED)
        whenever(cognitoService.getUser(target.email)).thenReturn(target)

        // When / Then
        assertThrows<BadRequestException> { service.enableUser(target.email, actor) }
        verify(cognitoService, never()).enableUser(any())
    }

    // --- resendInvite ---

    @Test
    fun `resendInvite resends to a pending user`() {
        // Given
        val target = user("new@adcca.pt", ADMIN_GROUP, status = AccountStatus.PENDING)
        whenever(cognitoService.getUser(target.email)).thenReturn(target)

        // When
        service.resendInvite(target.email, actor)

        // Then
        verify(cognitoService).resendInvitation(target.email)
    }

    @Test
    fun `resendInvite rejects a user who already set a password`() {
        // Given
        val target = user("done@adcca.pt", ADMIN_GROUP)
        whenever(cognitoService.getUser(target.email)).thenReturn(target)

        // When / Then
        val ex = assertThrows<BadRequestException> { service.resendInvite(target.email, actor) }
        assertEquals(Messages.USER_INVITE_NOT_PENDING, ex.message)
        verify(cognitoService, never()).resendInvitation(any())
    }

    // --- inviteAdmin ---

    @Test
    fun `inviteAdmin re-enables a disabled account before inviting`() {
        // Given
        val target = user("old@adcca.pt", status = AccountStatus.DISABLED)
        whenever(cognitoService.getUser(target.email)).thenReturn(target)

        // When
        service.inviteAdmin(target.email, actor)

        // Then
        inOrder(cognitoService) {
            verify(cognitoService).enableUser(target.email)
            verify(cognitoService).inviteAdminAccount(target.email)
        }
    }
}
