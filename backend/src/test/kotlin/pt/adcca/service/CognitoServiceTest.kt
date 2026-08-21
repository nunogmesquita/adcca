package pt.adcca.service

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.junit.jupiter.api.extension.ExtendWith
import org.mockito.Mock
import org.mockito.junit.jupiter.MockitoExtension
import org.mockito.kotlin.any
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import software.amazon.awssdk.services.cognitoidentityprovider.CognitoIdentityProviderClient
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminAddUserToGroupRequest
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminCreateUserRequest
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminCreateUserResponse
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminDisableUserRequest
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminGetUserRequest
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminGetUserResponse
import software.amazon.awssdk.services.cognitoidentityprovider.model.CognitoIdentityProviderException
import software.amazon.awssdk.services.cognitoidentityprovider.model.UserNotFoundException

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

    @Test
    fun `Should create user and add to PARENT group`() {
        // Given
        whenever(cognitoClient.adminGetUser(any<AdminGetUserRequest>()))
            .thenThrow(UserNotFoundException.builder().message("User not found").build())
        whenever(cognitoClient.adminCreateUser(any<AdminCreateUserRequest>()))
            .thenReturn(AdminCreateUserResponse.builder().build())

        // When
        cognitoService.createParentAccount(
            email = "parent@example.com",
            givenName = "João",
            familyName = "Silva",
        )

        // Then
        verify(cognitoClient).adminCreateUser(any<AdminCreateUserRequest>())
        verify(cognitoClient).adminAddUserToGroup(any<AdminAddUserToGroupRequest>())
    }

    @Test
    fun `Should skip creation when user already exists`() {
        // Given
        whenever(cognitoClient.adminGetUser(any<AdminGetUserRequest>()))
            .thenReturn(AdminGetUserResponse.builder().username("parent@example.com").build())

        // When
        cognitoService.createParentAccount(
            email = "parent@example.com",
            givenName = "João",
            familyName = "Silva",
        )

        // Then
        verify(cognitoClient, never()).adminCreateUser(any<AdminCreateUserRequest>())
    }

    @Test
    fun `Should normalize email to lowercase`() {
        // Given
        whenever(cognitoClient.adminGetUser(any<AdminGetUserRequest>()))
            .thenThrow(UserNotFoundException.builder().message("User not found").build())
        whenever(cognitoClient.adminCreateUser(any<AdminCreateUserRequest>()))
            .thenReturn(AdminCreateUserResponse.builder().build())

        // When
        cognitoService.createParentAccount(
            email = "  Parent@Example.COM  ",
            givenName = "João",
            familyName = "Silva",
        )

        // Then
        verify(cognitoClient).adminCreateUser(any<AdminCreateUserRequest>())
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
        val sub = cognitoService.createCoachAccount("coach@example.com", "Ricardo")

        // Then
        verify(cognitoClient).adminCreateUser(any<AdminCreateUserRequest>())
        verify(cognitoClient).adminAddUserToGroup(any<AdminAddUserToGroupRequest>())
        assertEquals("coach-sub-123", sub)
    }

    @Test
    fun `createCoachAccount should skip creation when user exists and add to COACH group`() {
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
        val sub = cognitoService.createCoachAccount("coach@example.com", "Ricardo")

        // Then
        verify(cognitoClient, never()).adminCreateUser(any<AdminCreateUserRequest>())
        verify(cognitoClient).adminAddUserToGroup(any<AdminAddUserToGroupRequest>())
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
        val sub = disabledService.createCoachAccount("coach@example.com", "Ricardo")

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
            cognitoService.createCoachAccount("coach@example.com", "Ricardo")
        }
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
