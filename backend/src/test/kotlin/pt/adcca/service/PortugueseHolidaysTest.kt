package pt.adcca.service

import java.time.LocalDate
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

class PortugueseHolidaysTest {

    @Test
    fun `easter is computed for known years`() {
        assertEquals(LocalDate.of(2026, 4, 5), PortugueseHolidays.easter(2026))
        assertEquals(LocalDate.of(2027, 3, 28), PortugueseHolidays.easter(2027))
        assertEquals(LocalDate.of(2024, 3, 31), PortugueseHolidays.easter(2024))
    }

    @Test
    fun `movable holidays follow easter`() {
        val byName = PortugueseHolidays.of(2027).associate { it.name to it.date }
        assertEquals(LocalDate.of(2027, 2, 9), byName["Carnaval"])
        assertEquals(LocalDate.of(2027, 3, 26), byName["Sexta-feira Santa"])
        assertEquals(LocalDate.of(2027, 5, 27), byName["Corpo de Deus"])
    }

    @Test
    fun `fixed holidays are all there, in date order`() {
        val holidays = PortugueseHolidays.of(2026)
        assertEquals(14, holidays.size)
        assertEquals(holidays.map { it.date }.sorted(), holidays.map { it.date })
        assertTrue(holidays.any { it.date == LocalDate.of(2026, 4, 25) && it.name == "Dia da Liberdade" })
        assertTrue(holidays.any { it.date == LocalDate.of(2026, 12, 25) })
    }
}
