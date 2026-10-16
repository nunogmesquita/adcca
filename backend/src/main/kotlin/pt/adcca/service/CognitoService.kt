package pt.adcca.service

import java.time.Instant
import org.slf4j.LoggerFactory
import org.springframework.beans.factory.annotation.Value
import org.springframework.stereotype.Service
import software.amazon.awssdk.services.cognitoidentityprovider.CognitoIdentityProviderClient
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminAddUserToGroupRequest
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminCreateUserRequest
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminDeleteUserRequest
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminDisableUserRequest
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminEnableUserRequest
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminGetUserRequest
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminGetUserResponse
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminListGroupsForUserRequest
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminRemoveUserFromGroupRequest
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminUpdateUserAttributesRequest
import software.amazon.awssdk.services.cognitoidentityprovider.model.AttributeType
import software.amazon.awssdk.services.cognitoidentityprovider.model.DeliveryMediumType
import software.amazon.awssdk.services.cognitoidentityprovider.model.ListUsersInGroupRequest
import software.amazon.awssdk.services.cognitoidentityprovider.model.ListUsersRequest
import software.amazon.awssdk.services.cognitoidentityprovider.model.MessageActionType
import software.amazon.awssdk.services.cognitoidentityprovider.model.UserNotFoundException
import software.amazon.awssdk.services.cognitoidentityprovider.model.UserStatusType
import software.amazon.awssdk.services.cognitoidentityprovider.model.UserType

const val ADMIN_GROUP = "ADMIN"
const val COACH_GROUP = "COACH"

enum class AccountStatus { ACTIVE, PENDING, DISABLED }

/** The Cognito user behind a coach: its id, and whether this call created it. */
data class CoachCognitoAccount(val sub: String?, val created: Boolean)

data class CognitoUser(
    val email: String,
    val name: String?,
    val sub: String?,
    val groups: Set<String>,
    val status: AccountStatus,
    val createdAt: Instant?,
)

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
     * Creates a coach account in Cognito and assigns them to the COACH group. The pool requires a
     * given and a family name, so they are sent with the invitation; otherwise the coach would be
     * asked for them at their first sign-in, and the sign-in would fail without them.
     * If the user already exists, enables them, adds them to the COACH group, fills in any missing
     * name, and resends the invitation if they never set a password.
     */
    fun createCoachAccount(email: String, givenName: String, familyName: String): CoachCognitoAccount {
        if (!enabled) {
            log.debug("Cognito disabled, skipping coach account creation for: {}", email)
            return CoachCognitoAccount("coach-sub-dev-${email.hashCode()}", created = true)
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
                            AttributeType.builder().name("given_name").value(givenName).build(),
                            AttributeType.builder().name("family_name").value(familyName).build(),
                            AttributeType.builder().name("name").value("$givenName $familyName").build(),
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
                fillMissingNames(normalizedEmail, existingUser, givenName, familyName)
                resendInvitationIfPending(normalizedEmail, existingUser.userStatus())
            }

            cognitoClient.adminAddUserToGroup(
                AdminAddUserToGroupRequest.builder()
                    .userPoolId(userPoolId)
                    .username(normalizedEmail)
                    .groupName(COACH_GROUP)
                    .build(),
            )

            val sub = cognitoClient.adminGetUser(
                AdminGetUserRequest.builder().userPoolId(userPoolId).username(normalizedEmail).build(),
            ).userAttributes().firstOrNull { it.name() == "sub" }?.value()
            return CoachCognitoAccount(sub, created = existingUser == null)
        } catch (e: software.amazon.awssdk.services.cognitoidentityprovider.model.CognitoIdentityProviderException) {
            log.error("Failed to create coach account for {}: {}", maskEmail(normalizedEmail), e.message, e)
            throw e
        }
    }

    /** Whether the user was invited but never replaced the temporary password. */
    fun isInvitationPending(email: String): Boolean {
        if (!enabled) return false
        return findUser(email.trim().lowercase())?.userStatus() == UserStatusType.FORCE_CHANGE_PASSWORD
    }

    /**
     * Resends a coach's invitation with a new temporary password. Any missing name is filled in
     * first, which also unblocks an account that was invited before names were sent.
     */
    fun resendCoachInvitation(email: String, givenName: String, familyName: String) {
        if (!enabled) return

        val normalizedEmail = email.trim().lowercase()
        val user = findUser(normalizedEmail) ?: return
        fillMissingNames(normalizedEmail, user, givenName, familyName)
        resendInvitationIfPending(normalizedEmail, user.userStatus())
    }

    /** Points the account at a new email. The user keeps their id; they sign in with the new one. */
    fun updateUserEmail(oldEmail: String, newEmail: String) {
        if (!enabled) return

        val normalizedNew = newEmail.trim().lowercase()
        cognitoClient.adminUpdateUserAttributes(
            AdminUpdateUserAttributesRequest.builder()
                .userPoolId(userPoolId)
                .username(oldEmail.trim().lowercase())
                .userAttributes(
                    AttributeType.builder().name("email").value(normalizedNew).build(),
                    AttributeType.builder().name("email_verified").value("true").build(),
                )
                .build(),
        )
        log.info("Changed Cognito email of {} to {}", maskEmail(oldEmail), maskEmail(normalizedNew))
    }

    /** Removes a user, for undoing an account that was created a moment ago. */
    fun deleteUser(email: String) {
        if (!enabled) return

        val normalizedEmail = email.trim().lowercase()
        cognitoClient.adminDeleteUser(
            AdminDeleteUserRequest.builder().userPoolId(userPoolId).username(normalizedEmail).build(),
        )
        log.info("Deleted Cognito account for: {}", maskEmail(normalizedEmail))
    }

    private fun fillMissingNames(
        email: String,
        user: AdminGetUserResponse,
        givenName: String,
        familyName: String,
    ) {
        val present = user.userAttributes().associate { it.name() to it.value() }
        val missing = listOf("given_name" to givenName, "family_name" to familyName)
            .filter { (name, _) -> present[name].isNullOrBlank() }
            .map { (name, value) -> AttributeType.builder().name(name).value(value).build() }
        if (missing.isEmpty()) return

        cognitoClient.adminUpdateUserAttributes(
            AdminUpdateUserAttributesRequest.builder()
                .userPoolId(userPoolId)
                .username(email)
                .userAttributes(missing)
                .build(),
        )
        log.info("Filled in missing names for Cognito user: {}", maskEmail(email))
    }

    /**
     * Lists every user in the pool with their groups. Three paged calls (all users, ADMIN, COACH)
     * rather than one group lookup per user.
     */
    fun listUsers(): List<CognitoUser> {
        if (!enabled) return emptyList()

        val users = mutableListOf<UserType>()
        var token: String? = null
        do {
            val page = cognitoClient.listUsers(
                ListUsersRequest.builder().userPoolId(userPoolId).paginationToken(token).build(),
            )
            users += page.users()
            token = page.paginationToken()
        } while (token != null)

        val usernamesByGroup = listOf(ADMIN_GROUP, COACH_GROUP).associateWith { usernamesInGroup(it) }
        return users.map { user ->
            toCognitoUser(
                attributes = user.attributes(),
                groups = usernamesByGroup.filterValues { user.username() in it }.keys,
                enabled = user.enabled(),
                status = user.userStatus(),
                createdAt = user.userCreateDate(),
            )
        }
    }

    /** Returns one user with their groups, or null when they don't exist (or Cognito is disabled). */
    fun getUser(email: String): CognitoUser? {
        if (!enabled) return null

        val normalizedEmail = email.trim().lowercase()
        val user = findUser(normalizedEmail) ?: return null

        val groups = mutableSetOf<String>()
        var token: String? = null
        do {
            val page = cognitoClient.adminListGroupsForUser(
                AdminListGroupsForUserRequest.builder()
                    .userPoolId(userPoolId)
                    .username(normalizedEmail)
                    .nextToken(token)
                    .build(),
            )
            page.groups().mapTo(groups) { it.groupName() }
            token = page.nextToken()
        } while (token != null)

        return toCognitoUser(
            attributes = user.userAttributes(),
            groups = groups,
            enabled = user.enabled(),
            status = user.userStatus(),
            createdAt = user.userCreateDate(),
        )
    }

    /** Adds a user to a Cognito group. Adding a user who is already in the group is a no-op. */
    fun addToGroup(email: String, groupName: String) {
        if (!enabled) return

        val normalizedEmail = email.trim().lowercase()
        cognitoClient.adminAddUserToGroup(
            AdminAddUserToGroupRequest.builder()
                .userPoolId(userPoolId)
                .username(normalizedEmail)
                .groupName(groupName)
                .build(),
        )
        log.info("Added {} to {} group in Cognito", maskEmail(normalizedEmail), groupName)
    }

    /** Enables a user account in Cognito. Enabling an already-enabled user is a no-op. */
    fun enableUser(email: String) {
        if (!enabled) return

        val normalizedEmail = email.trim().lowercase()
        cognitoClient.adminEnableUser(
            AdminEnableUserRequest.builder()
                .userPoolId(userPoolId)
                .username(normalizedEmail)
                .build(),
        )
        log.info("Enabled Cognito account for: {}", maskEmail(normalizedEmail))
    }

    /** Resends the invitation with a new temporary password, restarting its validity. */
    fun resendInvitation(email: String) {
        if (!enabled) return

        resendInvitationIfPending(email.trim().lowercase(), UserStatusType.FORCE_CHANGE_PASSWORD)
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
        } catch (e: UserNotFoundException) {
            log.warn(
                "{} no longer exists in Cognito, nothing to remove from {}",
                maskEmail(normalizedEmail),
                groupName,
                e,
            )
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
        } catch (e: UserNotFoundException) {
            log.warn("{} no longer exists in Cognito, nothing to disable", maskEmail(normalizedEmail), e)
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

    private fun usernamesInGroup(groupName: String): Set<String> {
        val usernames = mutableSetOf<String>()
        var token: String? = null
        do {
            val page = cognitoClient.listUsersInGroup(
                ListUsersInGroupRequest.builder()
                    .userPoolId(userPoolId)
                    .groupName(groupName)
                    .nextToken(token)
                    .build(),
            )
            page.users().mapTo(usernames) { it.username() }
            token = page.nextToken()
        } while (token != null)
        return usernames
    }

    private fun toCognitoUser(
        attributes: List<AttributeType>,
        groups: Set<String>,
        enabled: Boolean?,
        status: UserStatusType?,
        createdAt: Instant?,
    ): CognitoUser {
        val attr = attributes.associate { it.name() to it.value() }
        val name = attr["name"]
            ?: listOfNotNull(attr["given_name"], attr["family_name"]).joinToString(" ").ifBlank { null }
        return CognitoUser(
            email = attr["email"].orEmpty(),
            name = name,
            sub = attr["sub"],
            groups = groups,
            status = when {
                enabled == false -> AccountStatus.DISABLED
                status == UserStatusType.FORCE_CHANGE_PASSWORD -> AccountStatus.PENDING
                else -> AccountStatus.ACTIVE
            },
            createdAt = createdAt,
        )
    }
}
