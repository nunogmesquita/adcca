package pt.adcca.service

import org.springframework.stereotype.Component
import pt.adcca.model.Parent
import pt.adcca.repository.CoachChildRepository
import pt.adcca.repository.CoachRepository

/**
 * The one definition of "coach's child" for the coach-child discount, never set by hand: the
 * guardian is an active coach or staff member (matched by NIF or email), or one of the guardian's
 * athletes is linked to one. Either way it stops by itself when they are deactivated or the link removed.
 */
@Component
class CoachChildRule(
    private val coachRepository: CoachRepository,
    private val coachChildRepository: CoachChildRepository,
) {

    fun applies(parent: Parent): Boolean = isActiveCoach(parent) || hasChildOfActiveCoach(parent)

    private fun hasChildOfActiveCoach(parent: Parent): Boolean {
        val id = parent.id ?: return false
        return coachChildRepository.existsByAthleteParentIdAndCoachActiveTrue(id)
    }

    private fun isActiveCoach(parent: Parent): Boolean {
        val nif = parent.nif?.trim()?.ifBlank { null }
        return coachRepository.existsByActiveTrueAndEmailIgnoreCase(parent.email.trim()) ||
            (nif != null && coachRepository.existsByActiveTrueAndNif(nif))
    }
}
