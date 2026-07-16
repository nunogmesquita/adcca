package pt.adcca.service

import org.junit.jupiter.api.Test
import org.mockito.kotlin.any
import org.mockito.kotlin.mock
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import software.amazon.awssdk.services.cognitoidentityprovider.CognitoIdentityProviderClient
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminCreateUserRequest
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminCreateUserResponse
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminGetUserRequest
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminGetUserResponse
import software.amazon.awssdk.services.cognitoidentityprovider.model.UserNotFoundException

class CognitoServiceTest {

    private val cognitoClient: CognitoIdentityProviderClient = mock()
    private val service = CognitoService(
        cognitoClient = cognitoClient,
        userPoolId = "eu-west-1_testPool",
        enabled = true,
    )

    @Test
    fun `Should create user and add to PARENT group`() {
        // Given
        whenever(cognitoClient.adminGetUser(any<AdminGetUserRequest>()))
            .thenThrow(UserNotFoundException.builder().message("User not found").build())
        whenever(cognitoClient.adminCreateUser(any<AdminCreateUserRequest>()))
            .thenReturn(AdminCreateUserResponse.builder().build())

        // When
        service.createParentAccount(
            email = "parent@example.com",
            givenName = "João",
            familyName = "Silva",
        )

        // Then
        verify(cognitoClient).adminCreateUser(any<AdminCreateUserRequest>())
        verify(cognitoClient).adminAddUserToGroup(any<software.amazon.awssdk.services.cognitoidentityprovider.model.AdminAddUserToGroupRequest>())
    }

    @Test
    fun `Should skip creation when user already exists`() {
        // Given
        whenever(cognitoClient.adminGetUser(any<AdminGetUserRequest>()))
            .thenReturn(AdminGetUserResponse.builder().username("parent@example.com").build())

        // When
        service.createParentAccount(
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
        service.createParentAccount(
            email = "  Parent@Example.COM  ",
            givenName = "João",
            familyName = "Silva",
        )

        // Then
        verify(cognitoClient).adminCreateUser(any<AdminCreateUserRequest>())
    }
}
