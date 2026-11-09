package pt.adcca.service

import pt.adcca.model.SetScore

/**
 * A volleyball result read set by set. Only what every format shares is checked: one to five sets,
 * each with a winner, and a match that is not drawn. Points per set and the two-point margin vary
 * between Minis, tournaments and the federated escalões, so they are left to the coach.
 */
object SetResult {
    const val MAX_SETS = 5
    const val MAX_POINTS = 99

    fun isValid(sets: List<SetScore>): Boolean =
        sets.size in 1..MAX_SETS &&
            sets.all { it.pointsFor in 0..MAX_POINTS && it.pointsAgainst in 0..MAX_POINTS } &&
            sets.none { it.pointsFor == it.pointsAgainst } &&
            won(sets) != lost(sets)

    fun won(sets: List<SetScore>): Int = sets.count { it.pointsFor > it.pointsAgainst }

    fun lost(sets: List<SetScore>): Int = sets.count { it.pointsAgainst > it.pointsFor }
}
