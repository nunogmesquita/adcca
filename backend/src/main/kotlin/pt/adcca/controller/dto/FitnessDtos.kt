package pt.adcca.controller.dto

import java.math.BigDecimal
import java.time.LocalDate
import java.util.UUID
import pt.adcca.service.FitnessStats

data class FitnessPoint(val date: LocalDate, val value: BigDecimal)

/** One player's results in a test this season, oldest first. */
data class FitnessPlayerEvolution(
    val athleteId: UUID,
    val name: String,
    /** The athlete's photo, a signed link; null without one. */
    val photoUrl: String?,
    val points: List<FitnessPoint>,
    /** From the first result to the last; null with only one. */
    val change: BigDecimal?,
    /** Null without two results, or with too few players to know what is noise. */
    val verdict: FitnessStats.Verdict?,
    /** The last result against the club's of this escalão and season; null with too few of them. */
    val percentile: Int?,
)

data class FitnessMetricEvolution(
    val metricId: UUID,
    val code: String,
    val name: String,
    val unit: String?,
    val higherIsBetter: Boolean,
    /** Null until the team has repeated this test in a retest. */
    val typicalError: Double?,
    /** The sessions that recorded it were not all run the same way, so they may not be comparable. */
    val protocolChanged: Boolean,
    /** The team's average in each session that recorded it, oldest first. */
    val averages: List<FitnessPoint>,
    val players: List<FitnessPlayerEvolution>,
)
