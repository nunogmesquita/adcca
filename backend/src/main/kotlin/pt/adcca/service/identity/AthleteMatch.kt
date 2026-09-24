package pt.adcca.service.identity

import pt.adcca.model.Athlete

/** An existing athlete that matched an incoming identity, with the strength of the match. */
data class AthleteMatch(
    val athlete: Athlete,
    val tier: MatchTier,
)
