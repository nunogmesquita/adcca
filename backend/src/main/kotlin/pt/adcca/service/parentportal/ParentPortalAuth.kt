package pt.adcca.service.parentportal

import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.error.ForbiddenException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Athlete
import pt.adcca.model.Parent
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.service.ParentVerificationTokenService

/**
 * Turns the parent portal's verification token into the parent it belongs to.
 *
 * The token proves the email; the parent is the row with that email, archived ones included (they
 * keep a read-only history). An anonymized parent no longer has a real email, so it never matches.
 * Every portal query goes through [parent] or [ownAthlete], so a parent only ever reaches their own
 * rows: another family's id answers 404, never 403, so ids cannot be probed.
 */
@Service
class ParentPortalAuth(
    private val tokenService: ParentVerificationTokenService,
    private val parentRepository: ParentRepository,
    private val athleteRepository: AthleteRepository,
) {

    @Transactional(readOnly = true)
    fun parent(token: String?): Parent {
        val email = tokenService.verifiedEmailOrNull(token)
            ?: throw ForbiddenException(Messages.PARENT_PORTAL_SESSION_EXPIRED, SESSION_EXPIRED)
        return parentRepository.findByEmailIncludingDeleted(email)
            .filter { it.anonymizedAt == null }
            .orElseThrow { ForbiddenException(Messages.PARENT_PORTAL_NOT_A_PARENT, NOT_A_PARENT) }
    }

    /** The athlete [athleteId] when it is one of [parent]'s children; 404 otherwise. */
    @Transactional(readOnly = true)
    fun ownAthlete(parent: Parent, athleteId: java.util.UUID): Athlete =
        athleteRepository.findByParentId(parent.id!!).firstOrNull { it.id == athleteId }
            ?: throw NotFoundException(Messages.ATHLETE_NOT_FOUND.format(athleteId))

    companion object {
        /** Error codes the portal reads to send the parent back to the code screen. */
        const val SESSION_EXPIRED = "PORTAL_SESSION_EXPIRED"
        const val NOT_A_PARENT = "NOT_A_PARENT"
    }
}
