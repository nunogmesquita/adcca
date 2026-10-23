package pt.adcca.config

import java.time.Instant
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.springframework.security.oauth2.jwt.Jwt

class CognitoTokenValidatorTest {

    private val validator = CognitoTokenValidator("spa-client")

    private fun jwt(vararg claims: Pair<String, Any>): Jwt =
        Jwt.withTokenValue("t").header("alg", "RS256").issuedAt(Instant.now()).subject("u")
            .claims { it.putAll(claims) }.build()

    @Test
    fun `accepts an ID token for the SPA client`() {
        assertFalse(validator.validate(jwt("token_use" to "id", "aud" to listOf("spa-client"))).hasErrors())
    }

    @Test
    fun `accepts an access token for the SPA client`() {
        assertFalse(validator.validate(jwt("token_use" to "access", "client_id" to "spa-client")).hasErrors())
    }

    @Test
    fun `rejects tokens issued to another client`() {
        assertTrue(validator.validate(jwt("token_use" to "id", "aud" to listOf("other"))).hasErrors())
        assertTrue(validator.validate(jwt("token_use" to "access", "client_id" to "other")).hasErrors())
    }

    @Test
    fun `rejects a missing or unknown token_use`() {
        assertTrue(validator.validate(jwt("aud" to listOf("spa-client"))).hasErrors())
        assertTrue(validator.validate(jwt("token_use" to "refresh", "aud" to listOf("spa-client"))).hasErrors())
    }

    @Test
    fun `without a configured client only token_use is checked`() {
        val open = CognitoTokenValidator("")
        assertFalse(open.validate(jwt("token_use" to "access", "client_id" to "any")).hasErrors())
        assertTrue(open.validate(jwt("token_use" to "other")).hasErrors())
    }
}
