package pt.adcca.service

import java.math.BigDecimal
import java.math.RoundingMode
import kotlin.math.abs
import kotlin.math.sqrt

/** Whether a change in a test is real or only the test's own noise, and how a result sits in the club. */
object FitnessStats {
    /** Below this many players a spread says nothing. */
    const val MIN_PLAYERS = 3

    /** Below this many results a percentile would point at individual players. */
    const val MIN_PEERS = 5

    private const val SWC_FACTOR = 0.2
    private const val PERCENT = 100.0
    private const val DECIMALS = 2

    enum class Verdict { IMPROVED, DECLINED, NOISE }

    /** Smallest worthwhile change: 0.2 of the spread between players (Hopkins). */
    fun smallestWorthwhileChange(baseline: List<Double>): Double? =
        sampleDeviation(baseline).takeIf { baseline.size >= MIN_PLAYERS && it > 0 }?.let { it * SWC_FACTOR }

    /** The test's own noise, from a repeat of the same session: SD of the differences over the root of 2. */
    fun typicalError(differences: List<Double>): Double? =
        if (differences.size < MIN_PLAYERS) null else sampleDeviation(differences) / sqrt(2.0)

    /** Real only past the smallest worthwhile change and, once a retest gave it, past root 2 of the typical error. */
    fun verdict(change: Double, swc: Double?, typicalError: Double?, higherIsBetter: Boolean): Verdict? {
        if (swc == null) return null
        val beyondNoise = abs(change) > swc && (typicalError == null || abs(change) > sqrt(2.0) * typicalError)
        return when {
            !beyondNoise -> Verdict.NOISE
            (change > 0) == higherIsBetter -> Verdict.IMPROVED
            else -> Verdict.DECLINED
        }
    }

    /** The share of results this one beats, counting ties as half; null with too few to compare. */
    fun percentile(value: Double, peers: List<Double>, higherIsBetter: Boolean): Int? {
        if (peers.size < MIN_PEERS) return null
        val beaten = peers.count { if (higherIsBetter) it < value else it > value }
        val tied = peers.count { it == value }
        return ((beaten + tied / 2.0) / peers.size * PERCENT).toInt()
    }

    /** How much slower the mean sprint was than the best one, as a percentage. */
    fun decrementPercent(best: BigDecimal, mean: BigDecimal?): BigDecimal? {
        if (mean == null || best.signum() <= 0 || mean < best) return null
        return mean.divide(best, DECIMALS + DECIMALS, RoundingMode.HALF_UP).minus(BigDecimal.ONE)
            .multiply(BigDecimal(PERCENT.toInt())).setScale(DECIMALS, RoundingMode.HALF_UP)
    }

    private fun sampleDeviation(values: List<Double>): Double {
        if (values.size < 2) return 0.0
        val mean = values.average()
        return sqrt(values.sumOf { (it - mean) * (it - mean) } / (values.size - 1))
    }
}
