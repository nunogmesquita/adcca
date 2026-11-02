package pt.adcca.controller.dto

import java.math.BigDecimal
import java.time.LocalDate
import java.util.UUID
import pt.adcca.service.FitnessStats

data class FitnessPlayerChange(
    val athleteId: UUID,
    val name: String,
    val before: BigDecimal?,
    val after: BigDecimal?,
    val change: BigDecimal?,
    /** Null without both results, or with too few players to know what is noise. */
    val verdict: FitnessStats.Verdict?,
    /** Against the club's results of this escalão and season; null with too few of them. */
    val percentile: Int?,
)

data class FitnessMetricComparison(
    val metricId: UUID,
    val name: String,
    val unit: String?,
    val higherIsBetter: Boolean,
    val smallestWorthwhileChange: Double?,
    /** Null until the team has repeated this test in a retest. */
    val typicalError: Double?,
    val players: List<FitnessPlayerChange>,
)

data class FitnessComparisonResponse(
    val fromDate: LocalDate,
    val toDate: LocalDate,
    /** The two sessions were run differently, so their results may not be comparable. */
    val protocolChanged: Boolean,
    val metrics: List<FitnessMetricComparison>,
)
