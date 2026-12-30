package pt.adcca.service

import java.time.LocalDate
import java.time.YearMonth
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test
import pt.adcca.error.BadRequestException

class SeasonDateWindowTest {

    @Test
    fun `resolve returns 1 Aug to 31 Jul of consecutive years`() {
        val (start, end) = SeasonDateWindow.resolve("2025/2026")

        assertEquals(LocalDate.of(2025, 8, 1), start)
        assertEquals(LocalDate.of(2026, 7, 31), end)
    }

    @Test
    fun `resolve trims surrounding whitespace`() {
        val (start, end) = SeasonDateWindow.resolve("  2030/2031  ")

        assertEquals(LocalDate.of(2030, 8, 1), start)
        assertEquals(LocalDate.of(2031, 7, 31), end)
    }

    @Test
    fun `consecutive season windows are contiguous with no gap or overlap`() {
        val (_, firstEnd) = SeasonDateWindow.resolve("2025/2026")
        val (secondStart, _) = SeasonDateWindow.resolve("2026/2027")

        assertEquals(firstEnd.plusDays(1), secondStart)
    }

    @Test
    fun `a date belongs to the season that turns over on 1 August`() {
        assertEquals("2025/2026", SeasonDateWindow.seasonOf(LocalDate.of(2026, 7, 31)))
        assertEquals("2026/2027", SeasonDateWindow.seasonOf(LocalDate.of(2026, 8, 1)))
        assertEquals("2026/2027", SeasonDateWindow.seasonOf(LocalDate.of(2026, 12, 31)))
        assertEquals("2025/2026", SeasonDateWindow.seasonOf(YearMonth.of(2026, 7)))
        assertEquals("2026/2027", SeasonDateWindow.seasonOf(YearMonth.of(2026, 8)))
        assertEquals("2026/2027", SeasonDateWindow.seasonOf(LocalDate.of(2027, 1, 1)))
        assertEquals(2025, SeasonDateWindow.startYearOf(LocalDate.of(2026, 2, 28)))
    }

    @Test
    fun `seasonOf agrees with resolve on every day of a season`() {
        val (start, end) = SeasonDateWindow.resolve("2026/2027")
        generateSequence(start.minusDays(1)) { it.plusDays(1) }.takeWhile { !it.isAfter(end.plusDays(1)) }
            .forEach { day ->
                val inside = !day.isBefore(start) && !day.isAfter(end)
                assertEquals(inside, SeasonDateWindow.seasonOf(day) == "2026/2027", day.toString())
            }
    }

    @Test
    fun `resolve rejects a malformed name`() {
        assertThrows(BadRequestException::class.java) { SeasonDateWindow.resolve("2025-2026") }
        assertThrows(BadRequestException::class.java) { SeasonDateWindow.resolve("abcd/efgh") }
        assertThrows(BadRequestException::class.java) { SeasonDateWindow.resolve("2025") }
    }

    @Test
    fun `resolve rejects non-consecutive years`() {
        assertThrows(BadRequestException::class.java) { SeasonDateWindow.resolve("2025/2027") }
    }
}
