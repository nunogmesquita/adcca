package pt.adcca.service

import pt.adcca.model.CoachKind

/** What each sport asks of the people and the roster; sports are named as the sports table has them. */
object SportRules {
    const val FUTSAL = "Futsal"
    const val VOLEIBOL = "Voleibol"

    /** Sports whose coaches get the whole portal (planning, games, physical data); the rest get attendance only. */
    private val FULL_COACH_FEATURES = setOf(FUTSAL, VOLEIBOL)

    fun hasFullCoachFeatures(sport: String): Boolean = sport in FULL_COACH_FEATURES

    /** Licences (TPTD, UEFA, Declaração de Vínculo) are for futsal coaches only, never for staff. */
    fun hasLicences(kind: CoachKind, sports: Collection<String>): Boolean =
        kind == CoachKind.COACH && FUTSAL in sports

    /** Only futsal and volleyball players wear numbered shirts. */
    fun hasJerseyNumbers(sport: String): Boolean = sport == FUTSAL || sport == VOLEIBOL

    /** Positions are recorded for futsal players only. */
    fun hasPositions(sport: String): Boolean = sport == FUTSAL

    /** The escalões, níveis and what each age records are futsal's. */
    fun hasAgeRules(sport: String): Boolean = sport == FUTSAL
}
