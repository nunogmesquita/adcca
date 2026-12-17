package pt.adcca.service

import java.time.LocalDate
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test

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
    fun `the week's load is the last seven days`() {
        val daily = mapOf(day(0) to 400, day(6) to 100, day(7) to 9999)
        assertEquals(500, PhysicalLoad.weekLoad(daily, today))
    }

    @Test
    fun `the change compares with the seven days before, as a plain percentage`() {
        val daily = mapOf(day(0) to 440, day(7) to 400)
        assertEquals(10, PhysicalLoad.weekChangePercent(daily, today))
        assertEquals(-50, PhysicalLoad.weekChangePercent(mapOf(day(0) to 200, day(8) to 400), today))
    }

    @Test
    fun `a first week has nothing to compare with`() {
        assertNull(PhysicalLoad.weekChangePercent(mapOf(day(0) to 400), today))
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
