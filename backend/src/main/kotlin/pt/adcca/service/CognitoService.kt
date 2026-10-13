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
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminGetUserResponse
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminRemoveUserFromGroupRequest
import software.amazon.awssdk.services.cognitoidentityprovider.model.AttributeType
import software.amazon.awssdk.services.cognitoidentityprovider.model.DeliveryMediumType
import software.amazon.awssdk.services.cognitoidentityprovider.model.MessageActionType
import software.amazon.awssdk.services.cognitoidentityprovider.model.UserNotFoundException
import software.amazon.awssdk.services.cognitoidentityprovider.model.UserStatusType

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
     * If they never set a password, the invitation is resent, since the first one may have expired.
     */
    fun inviteAdminAccount(email: String) {
        if (!enabled) {
            log.debug("Cognito disabled, skipping admin invite for: {}", email)
            return
        }

        val normalizedEmail = email.trim().lowercase()

        try {
            val existingUser = findUser(normalizedEmail)
            if (existingUser == null) {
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
            } else {
                log.info("Cognito user already exists for email: {}, adding to ADMIN group", maskEmail(normalizedEmail))
                resendInvitationIfPending(normalizedEmail, existingUser.userStatus())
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
     * If the user already exists, adds them to the COACH group, and resends the invitation if they
     * never set a password.
     * Returns the Cognito user "sub" attribute (unique ID).
     */
    fun createCoachAccount(email: String, name: String): String? {
        if (!enabled) {
            log.debug("Cognito disabled, skipping coach account creation for: {}", email)
            return "coach-sub-dev-${email.hashCode()}"
        }

        val normalizedEmail = email.trim().lowercase()

        try {
            val existingUser = findUser(normalizedEmail)
            if (existingUser == null) {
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
                resendInvitationIfPending(normalizedEmail, existingUser.userStatus())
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
     * Removes a user from a Cognito group. Removing a user who isn't in the group is a no-op.
     */
    fun removeFromGroup(email: String, groupName: String) {
        if (!enabled) {
            log.debug("Cognito disabled, skipping removal of {} from {}", email, groupName)
            return
        }

        val normalizedEmail = email.trim().lowercase()

        try {
            cognitoClient.adminRemoveUserFromGroup(
                AdminRemoveUserFromGroupRequest.builder()
                    .userPoolId(userPoolId)
                    .username(normalizedEmail)
                    .groupName(groupName)
                    .build(),
            )
            log.info("Removed {} from {} group in Cognito", maskEmail(normalizedEmail), groupName)
        } catch (e: software.amazon.awssdk.services.cognitoidentityprovider.model.CognitoIdentityProviderException) {
            log.error("Failed to remove {} from {}: {}", maskEmail(normalizedEmail), groupName, e.message, e)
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

    private fun findUser(email: String): AdminGetUserResponse? {
        return try {
            cognitoClient.adminGetUser(
                AdminGetUserRequest.builder()
                    .userPoolId(userPoolId)
                    .username(email)
                    .build(),
            )
        } catch (e: UserNotFoundException) {
            log.debug("User not found in Cognito: {}", email, e)
            null
        }
    }

    /**
     * Resends the invitation with a new temporary password when the user never replaced the first
     * one. Cognito doesn't delete users whose temporary password expired; they stay in
     * FORCE_CHANGE_PASSWORD and can only get in with a fresh invitation.
     */
    private fun resendInvitationIfPending(email: String, status: UserStatusType?) {
        if (status != UserStatusType.FORCE_CHANGE_PASSWORD) return

        cognitoClient.adminCreateUser(
            AdminCreateUserRequest.builder()
                .userPoolId(userPoolId)
                .username(email)
                .messageAction(MessageActionType.RESEND)
                .desiredDeliveryMediums(DeliveryMediumType.EMAIL)
                .build(),
        )
        log.info("Resent Cognito invitation to: {}", maskEmail(email))
    }
}
