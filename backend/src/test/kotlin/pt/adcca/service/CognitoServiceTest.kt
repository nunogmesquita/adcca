package pt.adcca.service

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertDoesNotThrow
import org.junit.jupiter.api.assertThrows
import org.junit.jupiter.api.extension.ExtendWith
import org.mockito.Mock
import org.mockito.junit.jupiter.MockitoExtension
import org.mockito.kotlin.any
import org.mockito.kotlin.argThat
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import software.amazon.awssdk.services.cognitoidentityprovider.CognitoIdentityProviderClient
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminAddUserToGroupRequest
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminCreateUserRequest
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminCreateUserResponse
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminDisableUserRequest
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminEnableUserRequest
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminGetUserRequest
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminUpdateUserAttributesRequest
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminDeleteUserRequest
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminGetUserResponse
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminListGroupsForUserRequest
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminListGroupsForUserResponse
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminRemoveUserFromGroupRequest
import software.amazon.awssdk.services.cognitoidentityprovider.model.CognitoIdentityProviderException
import software.amazon.awssdk.services.cognitoidentityprovider.model.GroupType
import software.amazon.awssdk.services.cognitoidentityprovider.model.ListUsersInGroupRequest
import software.amazon.awssdk.services.cognitoidentityprovider.model.ListUsersInGroupResponse
import software.amazon.awssdk.services.cognitoidentityprovider.model.ListUsersRequest
import software.amazon.awssdk.services.cognitoidentityprovider.model.ListUsersResponse
import software.amazon.awssdk.services.cognitoidentityprovider.model.MessageActionType
import software.amazon.awssdk.services.cognitoidentityprovider.model.UserNotFoundException
import software.amazon.awssdk.services.cognitoidentityprovider.model.UserStatusType
import software.amazon.awssdk.services.cognitoidentityprovider.model.UserType

@ExtendWith(MockitoExtension::class)
class CognitoServiceTest {

    private lateinit var cognitoService: CognitoService

    @Mock
    private lateinit var cognitoClient: CognitoIdentityProviderClient

    @BeforeEach
    fun setUp() {
        cognitoService = CognitoService(
            cognitoClient = cognitoClient,
            userPoolId = "eu-west-1_testPool",
            enabled = true,
        )
    }

    // --- inviteAdminAccount ---

    @Test
    fun `inviteAdminAccount should create new user and add to ADMIN group`() {
        // Given
        whenever(cognitoClient.adminGetUser(any<AdminGetUserRequest>()))
            .thenThrow(UserNotFoundException.builder().message("User not found").build())
        whenever(cognitoClient.adminCreateUser(any<AdminCreateUserRequest>()))
            .thenReturn(AdminCreateUserResponse.builder().build())

        // When
        cognitoService.inviteAdminAccount("admin@example.com")

        // Then
        verify(cognitoClient).adminCreateUser(any<AdminCreateUserRequest>())
        verify(cognitoClient).adminAddUserToGroup(any<AdminAddUserToGroupRequest>())
    }

    @Test
    fun `inviteAdminAccount should skip creation and only add to ADMIN group when user already exists`() {
        // Given
        whenever(cognitoClient.adminGetUser(any<AdminGetUserRequest>()))
            .thenReturn(AdminGetUserResponse.builder().username("admin@example.com").build())

        // When
        cognitoService.inviteAdminAccount("admin@example.com")

        // Then
        verify(cognitoClient, never()).adminCreateUser(any<AdminCreateUserRequest>())
        verify(cognitoClient).adminAddUserToGroup(any<AdminAddUserToGroupRequest>())
    }

    @Test
    fun `inviteAdminAccount resends the invitation when the user never set a password`() {
        // Given: the first invitation's temporary password may have expired
        whenever(cognitoClient.adminGetUser(any<AdminGetUserRequest>()))
            .thenReturn(
                AdminGetUserResponse.builder()
                    .username("admin@example.com")
                    .userStatus(UserStatusType.FORCE_CHANGE_PASSWORD)
                    .build(),
            )
        whenever(cognitoClient.adminCreateUser(any<AdminCreateUserRequest>()))
            .thenReturn(AdminCreateUserResponse.builder().build())

        // When
        cognitoService.inviteAdminAccount("admin@example.com")

        // Then
        verify(cognitoClient).adminCreateUser(
            argThat<AdminCreateUserRequest> {
                messageAction() == MessageActionType.RESEND && username() == "admin@example.com"
            },
        )
        verify(cognitoClient).adminAddUserToGroup(any<AdminAddUserToGroupRequest>())
    }

    @Test
    fun `inviteAdminAccount does not resend the invitation to a confirmed user`() {
        // Given
        whenever(cognitoClient.adminGetUser(any<AdminGetUserRequest>()))
            .thenReturn(
                AdminGetUserResponse.builder()
                    .username("admin@example.com")
                    .userStatus(UserStatusType.CONFIRMED)
                    .build(),
            )

        // When
        cognitoService.inviteAdminAccount("admin@example.com")

        // Then
        verify(cognitoClient, never()).adminCreateUser(any<AdminCreateUserRequest>())
        verify(cognitoClient).adminAddUserToGroup(any<AdminAddUserToGroupRequest>())
    }

    @Test
    fun `inviteAdminAccount should normalize email to lowercase`() {
        // Given
        whenever(cognitoClient.adminGetUser(any<AdminGetUserRequest>()))
            .thenThrow(UserNotFoundException.builder().message("User not found").build())
        whenever(cognitoClient.adminCreateUser(any<AdminCreateUserRequest>()))
            .thenReturn(AdminCreateUserResponse.builder().build())

        // When
        cognitoService.inviteAdminAccount("  Admin@Example.COM  ")

        // Then
        verify(cognitoClient).adminCreateUser(any<AdminCreateUserRequest>())
        verify(cognitoClient).adminAddUserToGroup(any<AdminAddUserToGroupRequest>())
    }

    @Test
    fun `inviteAdminAccount should propagate Cognito exception`() {
        // Given
        whenever(cognitoClient.adminGetUser(any<AdminGetUserRequest>()))
            .thenThrow(UserNotFoundException.builder().message("User not found").build())
        whenever(cognitoClient.adminCreateUser(any<AdminCreateUserRequest>()))
            .thenThrow(CognitoIdentityProviderException.builder().message("Service error").build())

        // When / Then
        assertThrows<CognitoIdentityProviderException> {
            cognitoService.inviteAdminAccount("admin@example.com")
        }
    }

    @Test
    fun `inviteAdminAccount should skip Cognito when disabled`() {
        // Given
        val disabledService = CognitoService(
            cognitoClient = cognitoClient,
            userPoolId = "eu-west-1_testPool",
            enabled = false,
        )

        // When
        disabledService.inviteAdminAccount("admin@example.com")

        // Then
        verify(cognitoClient, never()).adminGetUser(any<AdminGetUserRequest>())
        verify(cognitoClient, never()).adminCreateUser(any<AdminCreateUserRequest>())
        verify(cognitoClient, never()).adminAddUserToGroup(any<AdminAddUserToGroupRequest>())
    }

    // --- createCoachAccount ---

    @Test
    fun `createCoachAccount should create new user and add to COACH group`() {
        // Given: first call = user not found (for existence check), second call = user found (to get sub)
        whenever(cognitoClient.adminGetUser(any<AdminGetUserRequest>()))
            .thenThrow(UserNotFoundException.builder().message("User not found").build())
            .thenReturn(
                AdminGetUserResponse.builder()
                    .username("coach@example.com")
                    .userAttributes(
                        software.amazon.awssdk.services.cognitoidentityprovider.model.AttributeType.builder()
                            .name("sub").value("coach-sub-123").build(),
                    )
                    .build(),
            )
        whenever(cognitoClient.adminCreateUser(any<AdminCreateUserRequest>()))
            .thenReturn(AdminCreateUserResponse.builder().build())

        // When
        val sub = cognitoService.createCoachAccount("coach@example.com", "Ricardo", "Silva").sub

        // Then
        verify(cognitoClient).adminCreateUser(any<AdminCreateUserRequest>())
        verify(cognitoClient).adminAddUserToGroup(any<AdminAddUserToGroupRequest>())
        assertEquals("coach-sub-123", sub)
    }

    @Test
    fun `createCoachAccount sends the given and family name with the invitation`() {
        whenever(cognitoClient.adminGetUser(any<AdminGetUserRequest>()))
            .thenThrow(UserNotFoundException.builder().message("User not found").build())
            .thenReturn(AdminGetUserResponse.builder().userAttributes(attr("sub", "s")).build())
        whenever(cognitoClient.adminCreateUser(any<AdminCreateUserRequest>()))
            .thenReturn(AdminCreateUserResponse.builder().build())

        val account = cognitoService.createCoachAccount("Coach@Example.com", "Rita", "da Costa")

        assertEquals(true, account.created)
        verify(cognitoClient).adminCreateUser(
            argThat<AdminCreateUserRequest> {
                val sent = userAttributes().associate { it.name() to it.value() }
                username() == "coach@example.com" &&
                    sent["given_name"] == "Rita" &&
                    sent["family_name"] == "da Costa" &&
                    sent["email"] == "coach@example.com"
            },
        )
    }

    @Test
    fun `createCoachAccount fills in names an existing user is missing and reports it was not created`() {
        whenever(cognitoClient.adminGetUser(any<AdminGetUserRequest>()))
            .thenReturn(AdminGetUserResponse.builder().userAttributes(attr("sub", "old")).build())

        val account = cognitoService.createCoachAccount("coach@example.com", "Rita", "Costa")

        assertEquals(false, account.created)
        verify(cognitoClient).adminUpdateUserAttributes(
            argThat<AdminUpdateUserAttributesRequest> {
                userAttributes().map { it.name() }.toSet() == setOf("given_name", "family_name")
            },
        )
    }

    @Test
    fun `createCoachAccount keeps the names an existing user already has`() {
        whenever(cognitoClient.adminGetUser(any<AdminGetUserRequest>()))
            .thenReturn(
                AdminGetUserResponse.builder()
                    .userAttributes(attr("sub", "old"), attr("given_name", "Rita"), attr("family_name", "Costa"))
                    .build(),
            )

        cognitoService.createCoachAccount("coach@example.com", "Outro", "Nome")

        verify(cognitoClient, never()).adminUpdateUserAttributes(any<AdminUpdateUserAttributesRequest>())
    }

    @Test
    fun `createCoachAccount re-enables an existing user and adds it to the COACH group`() {
        // Given
        whenever(cognitoClient.adminGetUser(any<AdminGetUserRequest>()))
            .thenReturn(
                AdminGetUserResponse.builder()
                    .username("coach@example.com")
                    .userAttributes(
                        software.amazon.awssdk.services.cognitoidentityprovider.model.AttributeType.builder()
                            .name("sub").value("existing-sub").build(),
                    )
                    .build(),
            )

        // When
        val sub = cognitoService.createCoachAccount("coach@example.com", "Ricardo", "Silva").sub

        // Then
        verify(cognitoClient, never()).adminCreateUser(any<AdminCreateUserRequest>())
        // A coach whose account was disabled must be able to sign in again.
        verify(cognitoClient).adminEnableUser(any<AdminEnableUserRequest>())
        verify(cognitoClient).adminAddUserToGroup(any<AdminAddUserToGroupRequest>())
        assertEquals("existing-sub", sub)
    }

    @Test
    fun `createCoachAccount resends the invitation when the user never set a password`() {
        // Given
        whenever(cognitoClient.adminGetUser(any<AdminGetUserRequest>()))
            .thenReturn(
                AdminGetUserResponse.builder()
                    .username("coach@example.com")
                    .userStatus(UserStatusType.FORCE_CHANGE_PASSWORD)
                    .userAttributes(
                        software.amazon.awssdk.services.cognitoidentityprovider.model.AttributeType.builder()
                            .name("sub").value("existing-sub").build(),
                    )
                    .build(),
            )
        whenever(cognitoClient.adminCreateUser(any<AdminCreateUserRequest>()))
            .thenReturn(AdminCreateUserResponse.builder().build())

        // When
        val sub = cognitoService.createCoachAccount("coach@example.com", "Ricardo", "Silva").sub

        // Then
        verify(cognitoClient).adminEnableUser(any<AdminEnableUserRequest>())
        verify(cognitoClient).adminCreateUser(
            argThat<AdminCreateUserRequest> { messageAction() == MessageActionType.RESEND },
        )
        assertEquals("existing-sub", sub)
    }

    @Test
    fun `createCoachAccount should return dev sub when disabled`() {
        // Given
        val disabledService = CognitoService(
            cognitoClient = cognitoClient,
            userPoolId = "eu-west-1_testPool",
            enabled = false,
        )

        // When
        val sub = disabledService.createCoachAccount("coach@example.com", "Ricardo", "Silva").sub

        // Then
        verify(cognitoClient, never()).adminGetUser(any<AdminGetUserRequest>())
        assert(sub != null && sub.startsWith("coach-sub-dev-"))
    }

    @Test
    fun `createCoachAccount should propagate Cognito exception`() {
        // Given
        whenever(cognitoClient.adminGetUser(any<AdminGetUserRequest>()))
            .thenThrow(UserNotFoundException.builder().message("User not found").build())
        whenever(cognitoClient.adminCreateUser(any<AdminCreateUserRequest>()))
            .thenThrow(CognitoIdentityProviderException.builder().message("Service error").build())

        // When / Then
        assertThrows<CognitoIdentityProviderException> {
            cognitoService.createCoachAccount("coach@example.com", "Ricardo", "Silva")
        }
    }

    // --- coach account lifecycle ---

    @Test
    fun `isInvitationPending is true only before the first password is set`() {
        whenever(cognitoClient.adminGetUser(any<AdminGetUserRequest>()))
            .thenReturn(AdminGetUserResponse.builder().userStatus(UserStatusType.FORCE_CHANGE_PASSWORD).build())
            .thenReturn(AdminGetUserResponse.builder().userStatus(UserStatusType.CONFIRMED).build())
            .thenThrow(UserNotFoundException.builder().message("gone").build())

        assertEquals(true, cognitoService.isInvitationPending("c@example.com"))
        assertEquals(false, cognitoService.isInvitationPending("c@example.com"))
        assertEquals(false, cognitoService.isInvitationPending("c@example.com"))
    }

    @Test
    fun `resendCoachInvitation fills the names then resends`() {
        whenever(cognitoClient.adminGetUser(any<AdminGetUserRequest>()))
            .thenReturn(
                AdminGetUserResponse.builder()
                    .userStatus(UserStatusType.FORCE_CHANGE_PASSWORD)
                    .userAttributes(attr("sub", "s"))
                    .build(),
            )
        whenever(cognitoClient.adminCreateUser(any<AdminCreateUserRequest>()))
            .thenReturn(AdminCreateUserResponse.builder().build())

        cognitoService.resendCoachInvitation("c@example.com", "Rita", "Costa")

        verify(cognitoClient).adminUpdateUserAttributes(any<AdminUpdateUserAttributesRequest>())
        verify(cognitoClient).adminCreateUser(
            argThat<AdminCreateUserRequest> { messageAction() == MessageActionType.RESEND },
        )
    }

    @Test
    fun `updateUserEmail points the account at the new email, verified`() {
        cognitoService.updateUserEmail(" Old@Example.com ", "New@Example.com")

        verify(cognitoClient).adminUpdateUserAttributes(
            argThat<AdminUpdateUserAttributesRequest> {
                val sent = userAttributes().associate { it.name() to it.value() }
                username() == "old@example.com" && sent["email"] == "new@example.com" &&
                    sent["email_verified"] == "true"
            },
        )
    }

    @Test
    fun `deleteUser removes the account`() {
        cognitoService.deleteUser("C@Example.com")

        verify(cognitoClient).adminDeleteUser(
            argThat<AdminDeleteUserRequest> { username() == "c@example.com" },
        )
    }

    @Test
    fun `account changes do nothing when Cognito is disabled`() {
        val disabled = CognitoService(cognitoClient = cognitoClient, userPoolId = "pool", enabled = false)

        disabled.updateUserEmail("a@example.com", "b@example.com")
        disabled.deleteUser("a@example.com")
        disabled.resendCoachInvitation("a@example.com", "A", "B")

        assertEquals(false, disabled.isInvitationPending("a@example.com"))
        org.mockito.Mockito.verifyNoInteractions(cognitoClient)
    }

    // --- listUsers / getUser ---

    private fun group(name: String) =
        software.amazon.awssdk.services.cognitoidentityprovider.model.GroupType.builder().groupName(name).build()

    private fun attr(name: String, value: String) =
        software.amazon.awssdk.services.cognitoidentityprovider.model.AttributeType.builder()
            .name(name).value(value).build()

    private fun userType(username: String, email: String, enabled: Boolean, status: UserStatusType) =
        UserType.builder()
            .username(username)
            .attributes(attr("email", email), attr("sub", username))
            .enabled(enabled)
            .userStatus(status)
            .build()

    @Test
    fun `listUsers pages through the pool and maps groups and status`() {
        // Given: two pages of users; one admin, one pending coach, one disabled
        whenever(cognitoClient.listUsers(any<ListUsersRequest>()))
            .thenReturn(
                ListUsersResponse.builder()
                    .users(userType("u1", "admin@example.com", true, UserStatusType.CONFIRMED))
                    .paginationToken("next")
                    .build(),
            )
            .thenReturn(
                ListUsersResponse.builder()
                    .users(
                        userType("u2", "coach@example.com", true, UserStatusType.FORCE_CHANGE_PASSWORD),
                        userType("u3", "old@example.com", false, UserStatusType.CONFIRMED),
                    )
                    .build(),
            )
        whenever(cognitoClient.listUsersInGroup(any<ListUsersInGroupRequest>())).thenAnswer {
            val group = it.getArgument<ListUsersInGroupRequest>(0).groupName()
            val usernames = if (group == ADMIN_GROUP) listOf("u1") else listOf("u2")
            ListUsersInGroupResponse.builder()
                .users(usernames.map { u -> UserType.builder().username(u).build() })
                .build()
        }

        // When
        val users = cognitoService.listUsers().associateBy { it.email }

        // Then
        assertEquals(setOf(ADMIN_GROUP), users.getValue("admin@example.com").groups)
        assertEquals(AccountStatus.ACTIVE, users.getValue("admin@example.com").status)
        assertEquals(setOf(COACH_GROUP), users.getValue("coach@example.com").groups)
        assertEquals(AccountStatus.PENDING, users.getValue("coach@example.com").status)
        assertEquals(emptySet<String>(), users.getValue("old@example.com").groups)
        assertEquals(AccountStatus.DISABLED, users.getValue("old@example.com").status)
    }

    @Test
    fun `getUser returns the user with their groups`() {
        // Given
        whenever(cognitoClient.adminGetUser(any<AdminGetUserRequest>()))
            .thenReturn(
                AdminGetUserResponse.builder()
                    .username("u1")
                    .userAttributes(attr("email", "admin@example.com"), attr("given_name", "Ana"))
                    .enabled(true)
                    .userStatus(UserStatusType.CONFIRMED)
                    .build(),
            )
        whenever(cognitoClient.adminListGroupsForUser(any<AdminListGroupsForUserRequest>()))
            .thenReturn(
                AdminListGroupsForUserResponse.builder()
                    .groups(GroupType.builder().groupName(ADMIN_GROUP).build())
                    .build(),
            )

        // When
        val user = cognitoService.getUser("Admin@Example.com")

        // Then
        assertEquals("admin@example.com", user?.email)
        assertEquals("Ana", user?.name)
        assertEquals(setOf(ADMIN_GROUP), user?.groups)
    }

    @Test
    fun `getUser returns null for an unknown user`() {
        // Given
        whenever(cognitoClient.adminGetUser(any<AdminGetUserRequest>()))
            .thenThrow(UserNotFoundException.builder().message("User not found").build())

        // When / Then
        assertEquals(null, cognitoService.getUser("ghost@example.com"))
    }

    // --- removeFromGroup ---

    @Test
    fun `removeFromGroup removes the normalized user from the group`() {
        // When
        cognitoService.removeFromGroup("  Coach@Example.com ", "COACH")

        // Then
        verify(cognitoClient).adminRemoveUserFromGroup(
            argThat<AdminRemoveUserFromGroupRequest> {
                username() == "coach@example.com" && groupName() == "COACH"
            },
        )
    }

    @Test
    fun `removeFromGroup should skip when disabled`() {
        // Given
        val disabledService = CognitoService(
            cognitoClient = cognitoClient,
            userPoolId = "eu-west-1_testPool",
            enabled = false,
        )

        // When
        disabledService.removeFromGroup("coach@example.com", "COACH")

        // Then
        verify(cognitoClient, never()).adminRemoveUserFromGroup(any<AdminRemoveUserFromGroupRequest>())
    }

    @Test
    fun `removeFromGroup ignores a user that no longer exists in Cognito`() {
        // Given
        whenever(cognitoClient.adminRemoveUserFromGroup(any<AdminRemoveUserFromGroupRequest>()))
            .thenThrow(UserNotFoundException.builder().message("User does not exist.").build())

        // When / Then
        assertDoesNotThrow { cognitoService.removeFromGroup("ghost@example.com", "COACH") }
    }

    @Test
    fun `disableUser ignores a user that no longer exists in Cognito`() {
        // Given
        whenever(cognitoClient.adminDisableUser(any<AdminDisableUserRequest>()))
            .thenThrow(UserNotFoundException.builder().message("User does not exist.").build())

        // When / Then
        assertDoesNotThrow { cognitoService.disableUser("ghost@example.com") }
    }

    // --- disableUser ---

    @Test
    fun `disableUser should call adminDisableUser`() {
        // When
        cognitoService.disableUser("coach@example.com")

        // Then
        verify(cognitoClient).adminDisableUser(any<AdminDisableUserRequest>())
    }

    @Test
    fun `disableUser should skip when disabled`() {
        // Given
        val disabledService = CognitoService(
            cognitoClient = cognitoClient,
            userPoolId = "eu-west-1_testPool",
            enabled = false,
        )

        // When
        disabledService.disableUser("coach@example.com")

        // Then
        verify(cognitoClient, never()).adminDisableUser(any<AdminDisableUserRequest>())
    }

    @Test
    fun `disableUser should propagate Cognito exception`() {
        // Given
        whenever(cognitoClient.adminDisableUser(any<AdminDisableUserRequest>()))
            .thenThrow(CognitoIdentityProviderException.builder().message("Service error").build())

        // When / Then
        assertThrows<CognitoIdentityProviderException> {
            cognitoService.disableUser("coach@example.com")
        }
    }
}
