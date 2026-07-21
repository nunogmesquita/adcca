package pt.adcca.config

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.mockito.InjectMocks
import org.mockito.junit.jupiter.MockitoExtension
import org.mockito.kotlin.mock
import org.mockito.kotlin.whenever
import org.springframework.security.core.authority.SimpleGrantedAuthority
import org.springframework.security.oauth2.jwt.Jwt

@ExtendWith(MockitoExtension::class)
class CognitoGroupsConverterTest {

    @InjectMocks
    private lateinit var cognitoGroupsConverter: CognitoGroupsConverter

    @Test
    fun `Should map cognito groups to Spring authorities`() {
        // Given
        val jwt: Jwt = mock()
        whenever(jwt.getClaimAsStringList("cognito:groups")).thenReturn(listOf("ADMIN", "PARENT"))

        // When
        val authorities = cognitoGroupsConverter.convert(jwt)

        // Then
        assertEquals(2, authorities.size)
        assertTrue(authorities.contains(SimpleGrantedAuthority("ROLE_ADMIN")))
        assertTrue(authorities.contains(SimpleGrantedAuthority("ROLE_PARENT")))
    }

    @Test
    fun `Should return empty authorities when no groups claim`() {
        // Given
        val jwt: Jwt = mock()
        whenever(jwt.getClaimAsStringList("cognito:groups")).thenReturn(null)

        // When
        val authorities = cognitoGroupsConverter.convert(jwt)

        // Then
        assertTrue(authorities.isEmpty())
    }

    @Test
    fun `Should handle single group`() {
        // Given
        val jwt: Jwt = mock()
        whenever(jwt.getClaimAsStringList("cognito:groups")).thenReturn(listOf("PARENT"))

        // When
        val authorities = cognitoGroupsConverter.convert(jwt)

        // Then
        assertEquals(1, authorities.size)
        assertTrue(authorities.contains(SimpleGrantedAuthority("ROLE_PARENT")))
    }
}
