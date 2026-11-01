package pt.adcca.service

import java.math.BigDecimal
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test
import pt.adcca.service.FitnessStats.Verdict

class FitnessStatsTest {

    @Test
    fun `the smallest worthwhile change is a fifth of the spread between players`() {
        // Values 10, 12, 14: sample SD 2.
        assertEquals(0.4, FitnessStats.smallestWorthwhileChange(listOf(10.0, 12.0, 14.0))!!, 1e-9)
    }

    @Test
    fun `with too few players or no spread there is no smallest worthwhile change`() {
        assertNull(FitnessStats.smallestWorthwhileChange(listOf(10.0, 12.0)))
        assertNull(FitnessStats.smallestWorthwhileChange(listOf(10.0, 10.0, 10.0)))
    }

    @Test
    fun `the typical error is the SD of the differences over root two`() {
        // Differences -1, 0, 1: sample SD 1.
        assertEquals(0.70711, FitnessStats.typicalError(listOf(-1.0, 0.0, 1.0))!!, 1e-4)
        assertNull(FitnessStats.typicalError(listOf(1.0, 2.0)))
    }

    @Test
    fun `before a retest a change only has to pass the smallest worthwhile change`() {
        assertEquals(Verdict.IMPROVED, FitnessStats.verdict(0.5, 0.4, null, higherIsBetter = true))
        assertEquals(Verdict.NOISE, FitnessStats.verdict(0.3, 0.4, null, higherIsBetter = true))
    }

    @Test
    fun `after a retest a change must also pass root two of the typical error`() {
        assertEquals(Verdict.NOISE, FitnessStats.verdict(0.5, 0.4, 0.5, higherIsBetter = true))
        assertEquals(Verdict.IMPROVED, FitnessStats.verdict(0.8, 0.4, 0.5, higherIsBetter = true))
    }

    @Test
    fun `a lower time is the improvement when lower is better`() {
        assertEquals(Verdict.IMPROVED, FitnessStats.verdict(-0.5, 0.1, null, higherIsBetter = false))
        assertEquals(Verdict.DECLINED, FitnessStats.verdict(0.5, 0.1, null, higherIsBetter = false))
    }

    @Test
    fun `no verdict without a smallest worthwhile change`() {
        assertNull(FitnessStats.verdict(5.0, null, null, higherIsBetter = true))
    }

    @Test
    fun `the percentile counts results beaten, ties as half, in the right direction`() {
        val peers = listOf(10.0, 11.0, 12.0, 13.0, 14.0)
        assertEquals(50, FitnessStats.percentile(12.0, peers, higherIsBetter = true))
        assertEquals(90, FitnessStats.percentile(10.0, peers, higherIsBetter = false))
    }

    @Test
    fun `a percentile needs enough results not to point at someone`() {
        assertNull(FitnessStats.percentile(1.0, listOf(1.0, 2.0, 3.0, 4.0), higherIsBetter = true))
    }

    @Test
    fun `the decrement compares the mean sprint with the best one`() {
        assertEquals(BigDecimal("5.00"), FitnessStats.decrementPercent(BigDecimal("4.00"), BigDecimal("4.20")))
        assertNull(FitnessStats.decrementPercent(BigDecimal("4.00"), null))
        assertNull(FitnessStats.decrementPercent(BigDecimal("4.00"), BigDecimal("3.90")))
    }
}
