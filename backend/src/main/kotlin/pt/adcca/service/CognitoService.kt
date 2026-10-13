package pt.adcca.service

import org.slf4j.LoggerFactory
import org.springframework.beans.factory.annotation.Value
import org.springframework.stereotype.Service
import software.amazon.awssdk.services.cognitoidentityprovider.CognitoIdentityProviderClient
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminAddUserToGroupRequest
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminCreateUserRequest
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminDisableUserRequest
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminEnableUserRequest
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminGetUserRequest
import software.amazon.awssdk.services.cognitoidentityprovider.model.AttributeType
import software.amazon.awssdk.services.cognitoidentityprovider.model.DeliveryMediumType
import software.amazon.awssdk.services.cognitoidentityprovider.model.UserNotFoundException

@Service
class CognitoService(
    private val cognitoClient: CognitoIdentityProviderClient,
    @Value($$"${cognito.user-pool-id}") private val userPoolId: String,
    @Value($$"${cognito.enabled:true}") private val enabled: Boolean,
) {

    private val log = LoggerFactory.getLogger(CognitoService::class.java)

    /**
     * Creates an admin account in Cognito (or promotes existing user) and assigns them to the ADMIN group.
     * The user will receive an email with a temporary password if they are new.
     * If the user already exists (e.g. a parent), they are simply added to the ADMIN group.
     */
    fun inviteAdminAccount(email: String) {
        if (!enabled) {
            log.debug("Cognito disabled, skipping admin invite for: {}", email)
            return
        }

        val normalizedEmail = email.trim().lowercase()

        try {
            if (userExists(normalizedEmail)) {
                log.info("Cognito user already exists for email: {}, adding to ADMIN group", maskEmail(normalizedEmail))
            } else {
                cognitoClient.adminCreateUser(
                    AdminCreateUserRequest.builder()
                        .userPoolId(userPoolId)
                        .username(normalizedEmail)
                        .userAttributes(
                            AttributeType.builder().name("email").value(normalizedEmail).build(),
                            AttributeType.builder().name("email_verified").value("true").build(),
                        )
                        .desiredDeliveryMediums(DeliveryMediumType.EMAIL)
                        .build(),
                )
                log.info("Created Cognito account for admin invite: {}", maskEmail(normalizedEmail))
            }

            cognitoClient.adminAddUserToGroup(
                AdminAddUserToGroupRequest.builder()
                    .userPoolId(userPoolId)
                    .username(normalizedEmail)
                    .groupName("ADMIN")
                    .build(),
            )

            log.info("Added {} to ADMIN group in Cognito", maskEmail(normalizedEmail))
        } catch (e: software.amazon.awssdk.services.cognitoidentityprovider.model.CognitoIdentityProviderException) {
            log.error("Failed to invite admin {}: {}", maskEmail(normalizedEmail), e.message, e)
            throw e
        }
    }

    /**
     * Creates a coach account in Cognito and assigns them to the COACH group.
     * If the user already exists, adds them to the COACH group.
     * Returns the Cognito user "sub" attribute (unique ID).
     */
    fun createCoachAccount(email: String, name: String): String? {
        if (!enabled) {
            log.debug("Cognito disabled, skipping coach account creation for: {}", email)
            return "coach-sub-dev-${email.hashCode()}"
        }

        val normalizedEmail = email.trim().lowercase()

        try {
            if (!userExists(normalizedEmail)) {
                cognitoClient.adminCreateUser(
                    AdminCreateUserRequest.builder()
                        .userPoolId(userPoolId)
                        .username(normalizedEmail)
                        .userAttributes(
                            AttributeType.builder().name("email").value(normalizedEmail).build(),
                            AttributeType.builder().name("email_verified").value("true").build(),
                            AttributeType.builder().name("name").value(name).build(),
                        )
                        .desiredDeliveryMediums(DeliveryMediumType.EMAIL)
                        .build(),
                )
                log.info("Created Cognito account for coach: {}", maskEmail(normalizedEmail))
            } else {
                // The account may have been disabled when the coach was deactivated; creating it
                // "again" must let them sign in. Enabling an already-enabled user is a no-op.
                cognitoClient.adminEnableUser(
                    AdminEnableUserRequest.builder()
                        .userPoolId(userPoolId)
                        .username(normalizedEmail)
                        .build(),
                )
                log.info(
                    "Cognito user already exists for email: {}, re-enabled and adding to COACH group",
                    maskEmail(normalizedEmail),
                )
            }

            cognitoClient.adminAddUserToGroup(
                AdminAddUserToGroupRequest.builder()
                    .userPoolId(userPoolId)
                    .username(normalizedEmail)
                    .groupName("COACH")
                    .build(),
            )

            // Retrieve the user's sub attribute
            val userResponse = cognitoClient.adminGetUser(
                AdminGetUserRequest.builder()
                    .userPoolId(userPoolId)
                    .username(normalizedEmail)
                    .build(),
            )
            return userResponse.userAttributes()
                .firstOrNull { it.name() == "sub" }
                ?.value()
        } catch (e: software.amazon.awssdk.services.cognitoidentityprovider.model.CognitoIdentityProviderException) {
            log.error("Failed to create coach account for {}: {}", maskEmail(normalizedEmail), e.message, e)
            throw e
        }
    }

    /**
     * Disables a user account in Cognito by their username (email).
     */
    fun disableUser(email: String) {
        if (!enabled) {
            log.debug("Cognito disabled, skipping disable user for: {}", email)
            return
        }

        val normalizedEmail = email.trim().lowercase()

        try {
            cognitoClient.adminDisableUser(
                AdminDisableUserRequest.builder()
                    .userPoolId(userPoolId)
                    .username(normalizedEmail)
                    .build(),
            )
            log.info("Disabled Cognito account for: {}", maskEmail(normalizedEmail))
        } catch (e: software.amazon.awssdk.services.cognitoidentityprovider.model.CognitoIdentityProviderException) {
            log.error("Failed to disable Cognito account for {}: {}", maskEmail(normalizedEmail), e.message, e)
            throw e
        }
    }

    private fun userExists(email: String): Boolean {
        return try {
            cognitoClient.adminGetUser(
                AdminGetUserRequest.builder()
                    .userPoolId(userPoolId)
                    .username(email)
                    .build(),
            )
            true
        } catch (e: UserNotFoundException) {
            log.debug("User not found in Cognito: {}", email, e)
            false
        }
    }
}
