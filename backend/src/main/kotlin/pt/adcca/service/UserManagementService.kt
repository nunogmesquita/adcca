package pt.adcca.service

import org.slf4j.LoggerFactory
import org.springframework.stereotype.Service
import pt.adcca.controller.dto.UserResponse
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.repository.CoachRepository

/**
 * Admin-facing management of Cognito accounts. Only the ADMIN role is managed here; coach access
 * stays with the coach page, so enabling or disabling a coach's account is refused.
 *
 * [actorEmail] is the signed-in admin; it's null when Cognito is disabled (local profile).
 */
@Service
class UserManagementService(
    private val cognitoService: CognitoService,
    private val coachRepository: CoachRepository,
) {

    private val log = LoggerFactory.getLogger(UserManagementService::class.java)

    fun listUsers(): List<UserResponse> {
        val users = cognitoService.listUsers()
        val coachIdsBySub = coachRepository.findByCognitoSubIn(users.mapNotNull { it.sub })
            .associate { it.cognitoSub to it.id.toString() }
        return users.map { it.toResponse(coachIdsBySub[it.sub]) }
    }

    fun inviteAdmin(email: String, actorEmail: String?): UserResponse {
        // Inviting someone whose account was disabled (e.g. a former admin) lets them back in.
        // Enable first, so a pending invitation is resent to an enabled account.
        if (cognitoService.getUser(email)?.status == AccountStatus.DISABLED) cognitoService.enableUser(email)
        cognitoService.inviteAdminAccount(email)
        log.info("{} invited {} as admin", maskEmail(actorEmail), maskEmail(email))
        return getUser(email)
    }

    fun grantAdmin(email: String, actorEmail: String?): UserResponse {
        val user = requireUser(email)
        cognitoService.addToGroup(email, ADMIN_GROUP)
        if (user.status == AccountStatus.DISABLED) cognitoService.enableUser(email)
        log.info("{} granted admin to {}", maskEmail(actorEmail), maskEmail(email))
        return getUser(email)
    }

    /** Removes the ADMIN role; an account left with no role is disabled, since it can do nothing. */
    fun revokeAdmin(email: String, actorEmail: String?): UserResponse {
        val user = requireUser(email)
        if (ADMIN_GROUP !in user.groups) throw BadRequestException(Messages.USER_NOT_ADMIN)
        requireNotSelfOrLastAdmin(user, actorEmail)

        cognitoService.removeFromGroup(email, ADMIN_GROUP)
        if ((user.groups - ADMIN_GROUP).isEmpty()) cognitoService.disableUser(email)
        log.info("{} revoked admin from {}", maskEmail(actorEmail), maskEmail(email))
        return getUser(email)
    }

    fun disableUser(email: String, actorEmail: String?): UserResponse {
        val user = requireUser(email)
        requireNotCoach(user)
        requireNotSelfOrLastAdmin(user, actorEmail)

        cognitoService.disableUser(email)
        log.info("{} disabled {}", maskEmail(actorEmail), maskEmail(email))
        return getUser(email)
    }

    fun enableUser(email: String, actorEmail: String?): UserResponse {
        requireNotCoach(requireUser(email))

        cognitoService.enableUser(email)
        log.info("{} enabled {}", maskEmail(actorEmail), maskEmail(email))
        return getUser(email)
    }

    fun resendInvite(email: String, actorEmail: String?): UserResponse {
        if (requireUser(email).status != AccountStatus.PENDING) {
            throw BadRequestException(Messages.USER_INVITE_NOT_PENDING)
        }

        cognitoService.resendInvitation(email)
        log.info("{} resent the invitation to {}", maskEmail(actorEmail), maskEmail(email))
        return getUser(email)
    }

    private fun getUser(email: String): UserResponse {
        val user = requireUser(email)
        val coachId = user.sub?.let { coachRepository.findByCognitoSub(it) }?.id?.toString()
        return user.toResponse(coachId)
    }

    private fun requireUser(email: String): CognitoUser =
        cognitoService.getUser(email) ?: throw NotFoundException(Messages.USER_NOT_FOUND)

    private fun requireNotCoach(user: CognitoUser) {
        if (COACH_GROUP in user.groups) throw BadRequestException(Messages.USER_IS_COACH)
    }

    /** An admin can't lock themselves out, and the association must keep at least one admin. */
    private fun requireNotSelfOrLastAdmin(user: CognitoUser, actorEmail: String?) {
        if (actorEmail != null && user.email.equals(actorEmail.trim(), ignoreCase = true)) {
            throw BadRequestException(Messages.USER_CANNOT_CHANGE_SELF)
        }
        if (ADMIN_GROUP !in user.groups || user.status == AccountStatus.DISABLED) return

        val otherActiveAdmins = cognitoService.listUsers().count {
            ADMIN_GROUP in it.groups && it.status != AccountStatus.DISABLED && it.email != user.email
        }
        if (otherActiveAdmins == 0) throw BadRequestException(Messages.USER_LAST_ADMIN)
    }
}

private fun CognitoUser.toResponse(coachId: String?) = UserResponse(
    email = email,
    name = name,
    groups = groups.sorted(),
    status = status,
    createdAt = createdAt,
    coachId = coachId,
)
