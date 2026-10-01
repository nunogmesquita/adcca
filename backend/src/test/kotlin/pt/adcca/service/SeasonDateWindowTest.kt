package pt.adcca.service

import java.time.LocalDate
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test
import pt.adcca.error.BadRequestException

class SeasonDateWindowTest {

    @Test
    fun `resolve returns 1 Sept to 31 Aug of consecutive years`() {
        val (start, end) = SeasonDateWindow.resolve("2025/2026")

        assertEquals(LocalDate.of(2025, 9, 1), start)
        assertEquals(LocalDate.of(2026, 8, 31), end)
    }

    @Test
    fun `resolve trims surrounding whitespace`() {
        val (start, end) = SeasonDateWindow.resolve("  2030/2031  ")

        assertEquals(LocalDate.of(2030, 9, 1), start)
        assertEquals(LocalDate.of(2031, 8, 31), end)
    }

    @Test
    fun `consecutive season windows are contiguous with no gap or overlap`() {
        val (_, firstEnd) = SeasonDateWindow.resolve("2025/2026")
        val (secondStart, _) = SeasonDateWindow.resolve("2026/2027")

        assertEquals(firstEnd.plusDays(1), secondStart)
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
