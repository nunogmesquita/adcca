package pt.adcca.service

import pt.adcca.model.Athlete

/**
 * Who an athlete's brothers and sisters are, for the sibling discount and for a parent's claim to it:
 * the other athletes of their parent, and the ones an admin linked. Archived ones have left the club.
 * To earn the discount one of them also needs an activity in the season (see [MonthlyFeeService]).
 */
object SiblingRule {

    fun siblingsOf(athlete: Athlete, athletesOfParent: List<Athlete>): List<Athlete> =
        (athletesOfParent + athlete.siblings)
            .filter { it.id != athlete.id && it.deletedAt == null }
            .distinctBy { it.id }
}
