package pt.adcca.service

import java.time.Instant
import java.time.temporal.ChronoUnit
import java.util.UUID
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Service
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Coach
import pt.adcca.model.CoachKind
import pt.adcca.repository.CoachRepository

/**
 * A coach's login: invite, resend, deactivate, reactivate and the changes that must reach Cognito.
 *
 * Cognito is always called first, so a failure there leaves the database untouched. A failure
 * saving afterwards undoes what Cognito just did where that is possible (an account created a
 * moment ago is deleted again), so the two never disagree about whether a coach can sign in.
 */
@Service
class CoachAccountService(
    private val coachRepository: CoachRepository,
    private val cognitoService: CognitoService,
) {

    private val log = LoggerFactory.getLogger(CoachAccountService::class.java)

    /** Creates the login and emails the invitation. */
    fun invite(id: UUID): Coach {
        val coach = find(id)
        if (coach.kind != CoachKind.COACH) throw BadRequestException(Messages.COACH_STAFF_NO_ACCOUNT)
        if (!coach.active) throw BadRequestException(Messages.COACH_INACTIVE)
        if (coach.cognitoSub != null) throw BadRequestException(Messages.COACH_ALREADY_HAS_ACCOUNT)

        val email = requireEmail(coach)
        val (given, family) = requireNames(coach)
        val account = cognitoService.createCoachAccount(email, given, family)
        return runCatching {
            coach.cognitoSub = account.sub
            coach.invitedAt = now()
            coachRepository.save(coach)
        }.onFailure { if (account.created) undoAccount(email) }.getOrThrow()
    }

    /** Sends a fresh temporary password to a coach who never set one. */
    fun resendInvite(id: UUID): Coach {
        val coach = find(id)
        if (!coach.active) throw BadRequestException(Messages.COACH_INACTIVE)
        if (coach.cognitoSub == null) throw BadRequestException(Messages.COACH_NO_ACCOUNT)

        val email = requireEmail(coach)
        if (!cognitoService.isInvitationPending(email)) throw BadRequestException(Messages.COACH_ALREADY_SIGNED_IN)

        val (given, family) = requireNames(coach)
        cognitoService.resendCoachInvitation(email, given, family)
        coach.invitedAt = now()
        return coachRepository.save(coach)
    }

    /** Stops the coach signing in. Their history, team staff and the login itself are kept. */
    fun deactivate(id: UUID): Coach {
        val coach = find(id)
        val loginEmail = coach.email?.takeIf { coach.cognitoSub != null }
        loginEmail?.let(::releaseLogin)
        coach.active = false
        return runCatching { coachRepository.save(coach) }
            .onFailure { loginEmail?.let(::restoreQuietly) }
            .getOrThrow()
    }

    /** Lets a deactivated coach sign in again, with the password and profile they already had. */
    fun reactivate(id: UUID): Coach {
        val coach = find(id)
        val email = coach.email
        if (coach.cognitoSub != null && email != null) restoreLogin(email)
        coach.active = true
        return coachRepository.save(coach)
    }

    /**
     * Called before a coach's email changes. The email is the login, so an invited coach's account
     * has to follow it, and cannot be left without one.
     */
    fun onEmailChanged(coach: Coach, newEmail: String?) {
        val old = coach.email
        if (coach.cognitoSub == null || old == null) return
        val replacement = newEmail?.trim()?.ifBlank { null } ?: throw BadRequestException(Messages.COACH_EMAIL_LOCKED)
        if (replacement.equals(old, ignoreCase = true)) return
        cognitoService.updateUserEmail(old, replacement)
    }

    /**
     * Takes the login away from someone who becomes STAFF: out of the COACH group, and the link to
     * the account is cleared so they read as having no login. Cognito is called first.
     */
    fun releaseForStaff(coach: Coach) {
        val email = coach.email
        if (coach.cognitoSub != null && email != null) releaseLogin(email)
        coach.cognitoSub = null
        coach.invitedAt = null
        coach.activatedAt = null
    }

    /** Takes the login away before the coach record is deleted. */
    fun releaseForDeletion(coach: Coach) {
        val email = coach.email
        if (coach.cognitoSub != null && email != null) releaseLogin(email)
    }

    /**
     * Takes coach access away. The user leaves the COACH group, and is disabled only when that was
     * their last group, so someone who is also an admin can still sign in as one.
     */
    private fun releaseLogin(email: String) {
        cognitoService.removeFromGroup(email, COACH_GROUP)
        val remaining = cognitoService.getUser(email)?.groups.orEmpty() - COACH_GROUP
        if (remaining.isEmpty()) cognitoService.disableUser(email)
    }

    /** Gives coach access back: enabled again and in the COACH group. */
    private fun restoreLogin(email: String) {
        cognitoService.enableUser(email)
        cognitoService.addToGroup(email, COACH_GROUP)
    }

    private fun find(id: UUID): Coach =
        coachRepository.findById(id).orElseThrow { NotFoundException(Messages.COACH_NOT_FOUND.format(id)) }

    private fun requireEmail(coach: Coach): String =
        coach.email?.trim()?.ifBlank { null } ?: throw BadRequestException(Messages.COACH_EMAIL_REQUIRED)

    /** Cognito needs both names; a single-word name can't be invited until a family name is added. */
    private fun requireNames(coach: Coach): Pair<String, String> {
        val given = coach.givenName?.trim()?.ifBlank { null }
        val family = coach.familyName?.trim()?.ifBlank { null }
        if (given == null || family == null) throw BadRequestException(Messages.COACH_FAMILY_NAME_REQUIRED)
        return given to family
    }

    private fun undoAccount(email: String) {
        runCatching { cognitoService.deleteUser(email) }
            .onFailure { log.error("Could not undo the Cognito account created for a coach invite", it) }
    }

    private fun restoreQuietly(email: String) {
        runCatching { restoreLogin(email) }
            .onFailure { log.error("Could not restore the Cognito account after a failed deactivation", it) }
    }

    private fun now(): Instant = Instant.now().truncatedTo(ChronoUnit.MICROS)
}
