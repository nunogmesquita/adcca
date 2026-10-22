package pt.adcca.service

import pt.adcca.model.Athlete

/**
 * The one definition of "has a sibling" for the sibling discount and every screen that shows it:
 * the athlete is explicitly linked to a sibling, or their parent has more than one athlete.
 */
object SiblingRule {

    fun applies(athlete: Athlete, athletesOfParent: Int): Boolean =
        athlete.siblings.isNotEmpty() || athletesOfParent > 1
}
