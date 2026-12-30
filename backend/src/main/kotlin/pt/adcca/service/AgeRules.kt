package pt.adcca.service

import pt.adcca.model.Team
import pt.adcca.model.enums.AgeBand
import pt.adcca.model.enums.Nivel

/** How much of the planning a team must fill in: from U13 it counts, at U11 it is optional. */
enum class PlanningNeed { NONE, OPTIONAL, REQUIRED }

/**
 * What a futsal team of an escalão records and shows, the one place these age rules live. The rest of
 * the app, and the frontend, read them through [TeamFeatures].
 */
data class AgeRules(
    val ageBand: AgeBand,
    /** Exercises and sessions tagged with princípios. Below U11, attendance and minutes only. */
    val tagging: Boolean,
    val planning: PlanningNeed,
    /** Weekly load and week change. */
    val loadNumbers: Boolean,
    val wellness: Boolean,
    val positions: Boolean,
    val tactics: Boolean,
    /** Leaderboards, top scorers and win percentage, hidden from the youngest. */
    val competitiveStats: Boolean,
    /** The test battery of the escalão, by metric code; other tests stay available. */
    val fitnessTests: List<String>,
) {
    companion object {
        private fun rules(band: AgeBand) = AgeRules(
            ageBand = band,
            tagging = band >= AgeBand.U11,
            planning = when {
                band >= AgeBand.U13 -> PlanningNeed.REQUIRED
                band == AgeBand.U11 -> PlanningNeed.OPTIONAL
                else -> PlanningNeed.NONE
            },
            loadNumbers = band >= AgeBand.U15,
            wellness = band >= AgeBand.U15,
            positions = band >= AgeBand.U15,
            tactics = band >= AgeBand.U13,
            competitiveStats = band >= AgeBand.U13,
            fitnessTests = FitnessBattery.of(band),
        )

        /** Null for other sports and for a futsal activity whose level is not an escalão. */
        fun of(sport: String, level: String): AgeRules? =
            if (SportRules.hasAgeRules(sport)) AgeBand.ofLevel(level)?.let { rules(it) } else null

        fun of(team: Team): AgeRules? = of(team.activity.sport, team.activity.level)

        /** The team's own level, or the one its escalão usually has. */
        fun nivelOf(team: Team): Nivel? = of(team)?.let { team.nivel ?: it.ageBand.defaultNivel }
    }
}
