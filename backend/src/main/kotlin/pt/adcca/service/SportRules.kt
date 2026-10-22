package pt.adcca.service

/** What each sport asks of the people and the roster; sports are named as the sports table has them. */
object SportRules {
    const val FUTSAL = "Futsal"
    const val VOLEIBOL = "Voleibol"

    /** Coaching licences (TPTD, UEFA) are recorded for futsal coaches only. */
    fun hasLicences(sports: Collection<String>): Boolean = FUTSAL in sports

    /** Only futsal and volleyball players wear numbered shirts. */
    fun hasJerseyNumbers(sport: String): Boolean = sport == FUTSAL || sport == VOLEIBOL

    /** Positions are recorded for futsal players only. */
    fun hasPositions(sport: String): Boolean = sport == FUTSAL
}
