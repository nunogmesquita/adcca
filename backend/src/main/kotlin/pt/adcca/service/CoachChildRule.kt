package pt.adcca.service

import org.springframework.stereotype.Component
import pt.adcca.model.CoachKind
import pt.adcca.model.Parent
import pt.adcca.repository.CoachChildRepository
import pt.adcca.repository.CoachRepository

/**
 * The one definition of "coach's child" for the coach-child discount, never set by hand: the
 * guardian is an active coach (matched by NIF or email), or one of the guardian's athletes is linked
 * to an active coach. Either way it stops by itself when the coach is deactivated or the link removed.
 * Monitors and staff do not count.
 */
@Component
class CoachChildRule(
    private val coachRepository: CoachRepository,
    private val coachChildRepository: CoachChildRepository,
) {

    fun applies(parent: Parent): Boolean = isActiveCoach(parent) || hasChildOfActiveCoach(parent)

    private fun hasChildOfActiveCoach(parent: Parent): Boolean {
        val id = parent.id ?: return false
        return coachChildRepository.existsByAthleteParentIdAndCoachActiveTrueAndCoachKind(id, CoachKind.COACH)
    }

    private fun isActiveCoach(parent: Parent): Boolean {
        val nif = parent.nif?.trim()?.ifBlank { null }
        return coachRepository.existsByActiveTrueAndKindAndEmailIgnoreCase(CoachKind.COACH, parent.email.trim()) ||
            (nif != null && coachRepository.existsByActiveTrueAndKindAndNif(CoachKind.COACH, nif))
    }
}
