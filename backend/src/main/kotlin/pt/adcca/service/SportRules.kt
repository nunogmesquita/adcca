package pt.adcca.service

/** What each sport asks of the people and the roster; sports are named as the sports table has them. */
object SportRules {
    const val FUTSAL = "Futsal"

    /** Coaching licences (TPTD, UEFA) are recorded for futsal coaches only. */
    fun hasLicences(sports: Collection<String>): Boolean = FUTSAL in sports
}
