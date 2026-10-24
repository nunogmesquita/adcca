package pt.adcca.service

import pt.adcca.model.Athlete

/**
 * The one definition of "has a sibling" for the sibling discount and every screen that shows it:
 * the athlete is explicitly linked to an active sibling, or their parent has more than one active
 * athlete. An archived sibling no longer trains, so it no longer earns the discount.
 */
object SiblingRule {

    /** [athletesOfParent] counts the parent's non-archived athletes. */
    fun applies(athlete: Athlete, athletesOfParent: Int): Boolean =
        athlete.siblings.any { it.deletedAt == null } || athletesOfParent > 1
}
