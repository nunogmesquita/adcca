package pt.adcca.service

import pt.adcca.model.CoachKind

/** What each sport asks of the people and the roster; sports are named as the sports table has them. */
object SportRules {
    const val FUTSAL = "Futsal"
    const val VOLEIBOL = "Voleibol"

    /** Licences (TPTD, UEFA, Declaração de Vínculo) are for futsal coaches only, never for staff. */
    fun hasLicences(kind: CoachKind, sports: Collection<String>): Boolean =
        kind == CoachKind.COACH && FUTSAL in sports

    /** Only futsal and volleyball players wear numbered shirts. */
    fun hasJerseyNumbers(sport: String): Boolean = sport == FUTSAL || sport == VOLEIBOL

    /** The exame médico-desportivo is asked of futsal and volleyball players only. */
    fun needsEmd(sport: String): Boolean = sport == FUTSAL || sport == VOLEIBOL

    /** The Futsal federation's registration form, handed in every season. */
    fun needsModelo2(sport: String): Boolean = sport == FUTSAL

    /** Volleyball's youngest, the Minis (A and B), play two to four a side without fixed positions. */
    fun isMinis(level: String): Boolean = level.trim().startsWith("Minis", ignoreCase = true)

    /** The escalões, níveis and what each age records are futsal's. */
    fun hasAgeRules(sport: String): Boolean = sport == FUTSAL
}
