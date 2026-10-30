package pt.adcca.service

import org.springframework.stereotype.Component
import pt.adcca.model.CoachKind
import pt.adcca.model.Parent
import pt.adcca.repository.CoachRepository

/**
 * The one definition of "coach's child" for the coach-child discount: an admin set the flag on
 * the parent, or the parent is an active coach (matched by NIF or email). The automatic match
 * stops by itself when the coach is deactivated; an admin flag stays until an admin removes it.
 */
@Component
class CoachChildRule(private val coachRepository: CoachRepository) {

    fun applies(parent: Parent): Boolean = parent.coachChildDiscount || isActiveCoach(parent)

    /** True when the discount comes from the coach match, which no flag change on the parent can remove. */
    fun isAutomatic(parent: Parent): Boolean = isActiveCoach(parent)

    private fun isActiveCoach(parent: Parent): Boolean {
        val nif = parent.nif?.trim()?.ifBlank { null }
        return coachRepository.existsByActiveTrueAndKindAndEmailIgnoreCase(CoachKind.COACH, parent.email.trim()) ||
            (nif != null && coachRepository.existsByActiveTrueAndKindAndNif(CoachKind.COACH, nif))
    }
}
