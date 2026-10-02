package pt.adcca.service

import java.math.BigDecimal
import java.time.LocalDate
import java.time.YearMonth
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

class BillingCalendarTest {

    // --- billingWindow / septemberOf ---

    @Test
    fun `billingWindow derives Sep to Jun inclusive from season name`() {
        val window = BillingCalendar.billingWindow("2025/2026")
        assertEquals(YearMonth.of(2025, 9), window.start)
        assertEquals(YearMonth.of(2026, 6), window.end)
    }

    @Test
    fun `billingWindow contains months within the season and excludes those outside`() {
        val window = BillingCalendar.billingWindow("2025/2026")
        assertTrue(window.contains(YearMonth.of(2025, 9)))
        assertTrue(window.contains(YearMonth.of(2026, 1)))
        assertTrue(window.contains(YearMonth.of(2026, 6)))
        assertFalse(window.contains(YearMonth.of(2025, 8)))
        assertFalse(window.contains(YearMonth.of(2026, 7)))
    }

    @Test
    fun `septemberOf returns the season's first billing month`() {
        assertEquals(YearMonth.of(2025, 9), BillingCalendar.septemberOf("2025/2026"))
    }

    @Test
    fun `billingWindow rejects invalid season names`() {
        assertThrows(IllegalArgumentException::class.java) {
            BillingCalendar.billingWindow("2025-2026")
        }
        assertThrows(IllegalArgumentException::class.java) {
            BillingCalendar.billingWindow("25/26")
        }
        assertThrows(IllegalArgumentException::class.java) {
            BillingCalendar.billingWindow("season")
        }
    }

    // --- prorationTier boundaries ---

    @Test
    fun `prorationTier is FULL up to and including day 9`() {
        assertEquals(ProrationTier.FULL, BillingCalendar.prorationTier(LocalDate.of(2025, 9, 1)))
        assertEquals(ProrationTier.FULL, BillingCalendar.prorationTier(LocalDate.of(2025, 9, 9)))
    }

    @Test
    fun `prorationTier is HALF between day 10 and day 20 inclusive`() {
        assertEquals(ProrationTier.HALF, BillingCalendar.prorationTier(LocalDate.of(2025, 9, 10)))
        assertEquals(ProrationTier.HALF, BillingCalendar.prorationTier(LocalDate.of(2025, 9, 15)))
        assertEquals(ProrationTier.HALF, BillingCalendar.prorationTier(LocalDate.of(2025, 9, 20)))
    }

    @Test
    fun `prorationTier is NEXT_MONTH from day 21 onwards`() {
        assertEquals(ProrationTier.NEXT_MONTH, BillingCalendar.prorationTier(LocalDate.of(2025, 9, 21)))
        assertEquals(ProrationTier.NEXT_MONTH, BillingCalendar.prorationTier(LocalDate.of(2025, 9, 30)))
    }

    @Test
    fun `tier percentages are 100 50 and 0`() {
        assertEquals(BigDecimal("100"), ProrationTier.FULL.percentage)
        assertEquals(BigDecimal("50"), ProrationTier.HALF.percentage)
        assertEquals(BigDecimal.ZERO, ProrationTier.NEXT_MONTH.percentage)
    }

    // --- firstBilledMonth ---

    @Test
    fun `firstBilledMonth is the start month for FULL and HALF tiers`() {
        assertEquals(YearMonth.of(2025, 9), BillingCalendar.firstBilledMonth(LocalDate.of(2025, 9, 5)))
        assertEquals(YearMonth.of(2025, 9), BillingCalendar.firstBilledMonth(LocalDate.of(2025, 9, 15)))
    }

    @Test
    fun `firstBilledMonth rolls to next month for NEXT_MONTH tier`() {
        assertEquals(YearMonth.of(2025, 10), BillingCalendar.firstBilledMonth(LocalDate.of(2025, 9, 25)))
    }

    @Test
    fun `firstBilledMonth crosses year boundary for late December start`() {
        assertEquals(YearMonth.of(2026, 1), BillingCalendar.firstBilledMonth(LocalDate.of(2025, 12, 22)))
    }

    // --- isJoinMonth / monthPercentage ---

    @Test
    fun `isJoinMonth is true only for the first billed month`() {
        val start = LocalDate.of(2025, 9, 15) // HALF -> first billed Sep
        assertTrue(BillingCalendar.isJoinMonth(start, YearMonth.of(2025, 9)))
        assertFalse(BillingCalendar.isJoinMonth(start, YearMonth.of(2025, 10)))
    }

    @Test
    fun `monthPercentage applies tier to join month, 100 later, 0 before`() {
        val start = LocalDate.of(2025, 9, 15) // HALF
        assertEquals(BigDecimal.ZERO, BillingCalendar.monthPercentage(start, YearMonth.of(2025, 8)))
        assertEquals(BillingCalendar.monthPercentage(start, YearMonth.of(2025, 9)), BigDecimal("50"))
        assertEquals(BillingCalendar.monthPercentage(start, YearMonth.of(2025, 10)), BigDecimal("100"))
    }

    @Test
    fun `monthPercentage for late joiner is 0 in start month and 100 from next month`() {
        val start = LocalDate.of(2025, 9, 25) // NEXT_MONTH
        assertEquals(BigDecimal.ZERO, BillingCalendar.monthPercentage(start, YearMonth.of(2025, 9)))
        assertEquals(BillingCalendar.monthPercentage(start, YearMonth.of(2025, 10)), BigDecimal("100"))
    }
}
