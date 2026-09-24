package pt.adcca.service.identity

import pt.adcca.model.Athlete

/** Builds the normalized identity view of a persisted athlete for matching. */
fun Athlete.toIdentity(): AthleteIdentity = AthleteIdentity.from(
    cc = cc,
    niss = niss,
    nif = nif,
    healthNumber = healthNumber,
    name = name,
    birthDate = birthDate,
)
