package pt.adcca.config

import org.springframework.beans.factory.annotation.Value
import org.springframework.security.oauth2.core.OAuth2Error
import org.springframework.security.oauth2.core.OAuth2ErrorCodes
import org.springframework.security.oauth2.core.OAuth2TokenValidator
import org.springframework.security.oauth2.core.OAuth2TokenValidatorResult
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.stereotype.Component

/**
 * Checks what the issuer check alone does not: that a Cognito token is an ID or access token
 * (`token_use`) and, when `cognito.client-id` is set, that it was issued to the SPA's app client.
 * ID tokens name the client in `aud`, access tokens in `client_id`. Spring Boot adds this bean to
 * the auto-configured JWT decoder's validators.
 */
@Component
class CognitoTokenValidator(
    @Value($$"${cognito.client-id:}") private val clientId: String,
) : OAuth2TokenValidator<Jwt> {

    override fun validate(token: Jwt): OAuth2TokenValidatorResult {
        val issuedTo = when (token.getClaimAsString("token_use")) {
            "id" -> token.audience.orEmpty()
            "access" -> listOfNotNull(token.getClaimAsString("client_id"))
            else -> return invalid("token_use must be id or access")
        }
        if (clientId.isNotBlank() && clientId !in issuedTo) return invalid("token was issued to another client")
        return OAuth2TokenValidatorResult.success()
    }

    private fun invalid(description: String) =
        OAuth2TokenValidatorResult.failure(OAuth2Error(OAuth2ErrorCodes.INVALID_TOKEN, description, null))
}
