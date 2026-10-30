package pt.adcca.service

import java.time.LocalDate
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test
import kotlin.math.sqrt

/** The training-load indicators, against loads worked out by hand. */
class PhysicalLoadTest {

    // A Sunday, so the week ending on it is Monday 5 to Sunday 11 October 2026.
    private val today = LocalDate.of(2026, 10, 11)

    private fun day(back: Long) = today.minusDays(back)

    @Test
    fun `sessions on the same day add up`() {
        val daily = PhysicalLoad.daily(listOf(day(0) to 300, day(0) to 120, day(2) to 450))
        assertEquals(mapOf(day(0) to 420, day(2) to 450), daily)
    }

    @Test
    fun `acute is the last seven days and chronic the weekly average of the last 28`() {
        // 400 each in the last four weeks: acute 400, chronic 400/week, ratio exactly 1.
        val daily = mapOf(day(0) to 400, day(7) to 400, day(14) to 400, day(21) to 400, day(35) to 9999)
        val result = PhysicalLoad.acuteChronic(daily, today)
        assertEquals(400, result.acute)
        assertEquals(400.0, result.chronicWeekly, 0.0001)
        assertEquals(1.0, result.ratio!!, 0.0001)
        assertEquals(LoadFlag.OK, result.flag)
    }

    @Test
    fun `a week more than one and a half times the usual is flagged high`() {
        // Three quiet weeks of 200 and a heavy one of 800: chronic 350, ratio 2.29.
        val daily = mapOf(day(0) to 800, day(8) to 200, day(15) to 200, day(22) to 200)
        val result = PhysicalLoad.acuteChronic(daily, today)
        assertEquals(LoadFlag.HIGH, result.flag)
        assertEquals(800 / 350.0, result.ratio!!, 0.0001)
    }

    @Test
    fun `a week under four fifths of the usual is flagged low`() {
        val daily = mapOf(day(0) to 100, day(8) to 500, day(15) to 500, day(22) to 500)
        assertEquals(LoadFlag.LOW, PhysicalLoad.acuteChronic(daily, today).flag)
    }

    @Test
    fun `the limits themselves are not flagged`() {
        // The acute week is part of the chronic average: with three earlier weeks of P and an acute A,
        // the ratio is 4A / (A + 3P). A = 900 over P = 500 is exactly 1.5; A = 300 over P = 400 is exactly 0.8.
        val atHigh = mapOf(day(0) to 900, day(8) to 500, day(15) to 500, day(22) to 500)
        assertEquals(1.5, PhysicalLoad.acuteChronic(atHigh, today).ratio!!, 0.0000001)
        assertEquals(LoadFlag.OK, PhysicalLoad.acuteChronic(atHigh, today).flag)
        val atLow = mapOf(day(0) to 300, day(8) to 400, day(15) to 400, day(22) to 400)
        assertEquals(0.8, PhysicalLoad.acuteChronic(atLow, today).ratio!!, 0.0000001)
        assertEquals(LoadFlag.OK, PhysicalLoad.acuteChronic(atLow, today).flag)
    }

    @Test
    fun `no recent load cannot be judged`() {
        val result = PhysicalLoad.acuteChronic(mapOf(day(40) to 500), today)
        assertEquals(LoadFlag.UNKNOWN, result.flag)
        assertNull(result.ratio)
        assertEquals(0, result.acute)
    }

    @Test
    fun `monotony is the mean daily load over its deviation, rest days counting as zero`() {
        // Loads over the 7 days: 100, 0, 100, 0, 100, 0, 100 -> mean 400/7, population sd as computed by hand.
        val daily = mapOf(day(0) to 100, day(2) to 100, day(4) to 100, day(6) to 100)
        val mean = 400 / 7.0
        val variance = (4 * (100 - mean) * (100 - mean) + 3 * mean * mean) / 7
        assertEquals(mean / sqrt(variance), PhysicalLoad.monotony(daily, today)!!, 0.0001)
    }

    @Test
    fun `monotony needs some variation`() {
        assertNull(PhysicalLoad.monotony(emptyMap(), today))
        val flat = (0L..6L).associate { day(it) to 200 }
        assertNull(PhysicalLoad.monotony(flat, today))
    }

    @Test
    fun `strain is the week's load times its monotony`() {
        assertEquals(1200.0, PhysicalLoad.strain(600, 2.0)!!, 0.0001)
        assertNull(PhysicalLoad.strain(600, null))
        assertNotNull(PhysicalLoad.monotony(mapOf(day(0) to 100), today))
    }

    @Test
    fun `weeks run Monday to Sunday, oldest first`() {
        val daily = mapOf(
            LocalDate.of(2026, 10, 5) to 300, // Monday of this week
            LocalDate.of(2026, 10, 11) to 100, // Sunday of this week
            LocalDate.of(2026, 10, 4) to 700, // Sunday of last week
            LocalDate.of(2026, 9, 21) to 50, // Monday two weeks before last
        )
        val weeks = PhysicalLoad.weekly(daily, today, 3)
        assertEquals(
            listOf(
                WeekLoad(LocalDate.of(2026, 9, 21), 50),
                WeekLoad(LocalDate.of(2026, 9, 28), 700),
                WeekLoad(LocalDate.of(2026, 10, 5), 400),
            ),
            weeks,
        )
    }
}
