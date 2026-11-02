package pt.adcca.controller.dto

import pt.adcca.model.enums.AgeBand

/** One escalão: aggregates only, with no athlete in them. */
data class ClubBandRow(
    val ageBand: AgeBand,
    val level: String,
    val athletes: Int,
    /** Share of game minutes by birth quarter, T1 to T4, in percent; null with too few to be anonymous. */
    val minutesShare: List<Int>?,
    /** Share of past trainings with the 11+ logged, in percent; null with none. */
    val preventionPercent: Int?,
    /** Injuries per 1,000 hours played and trained; null with too few hours to mean anything. */
    val injuriesPer1000h: Double?,
)

data class ClubViewResponse(val season: String, val bands: List<ClubBandRow>)
