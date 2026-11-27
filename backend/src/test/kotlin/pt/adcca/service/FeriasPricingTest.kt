package pt.adcca.service

import java.math.BigDecimal
import java.time.LocalDate
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import pt.adcca.model.FeriasDesportivasDailyProgram
import pt.adcca.model.FeriasDesportivasEdition
import pt.adcca.model.FeriasDesportivasType

class FeriasPricingTest {

    private val prices = FeriasPrices(day = BigDecimal("20"), week = BigDecimal("70"), edition = BigDecimal("130"))

    private fun dec(day: Int) = LocalDate.of(2026, 12, day)
    private fun jan(day: Int) = LocalDate.of(2027, 1, day)

    /** Natal 2026/2027: Mon 21 Dec to Fri 1 Jan. 25 Dec and 1 Jan are holidays. */
    private fun natal(vararg closed: LocalDate) = FeriasDesportivasEdition(
        name = "Natal",
        type = FeriasDesportivasType.CHRISTMAS,
        startDate = dec(21),
        endDate = jan(1),
        season = "2026/2027",
    ).also { edition ->
        closed.forEach { edition.dailyPrograms.add(FeriasDesportivasDailyProgram(edition, it, closed = true)) }
    }

    @Test
    fun `holidays and closed days are not open days`() {
        val open = FeriasCalendar.openDays(natal(dec(24), dec(31)))

        assertEquals(listOf(dec(21), dec(22), dec(23), dec(28), dec(29), dec(30)), open)
        assertEquals(listOf("Natal", "Ano Novo"), FeriasCalendar.holidays(natal()).map { it.name })
    }

    @Test
    fun `a week with a holiday is full when all its open days are booked`() {
        val open = FeriasCalendar.openDays(natal()) // 21-24 and 28-31 Dec
        val quote = FeriasPricing.quote(open, listOf(dec(21), dec(22), dec(23), dec(24)), prices)

        assertEquals(0, BigDecimal("70").compareTo(quote.total)) // not 4 x 20
        assertEquals(1, quote.fullWeeks)
    }

    @Test
    fun `a short week never costs more than its days`() {
        // Edition ending on Monday 4 Jan: that week has a single open day.
        val edition = natal().also { it.endDate = jan(4) }
        val quote = FeriasPricing.quote(FeriasCalendar.openDays(edition), listOf(jan(4)), prices)

        assertEquals(0, BigDecimal("20").compareTo(quote.total))
        assertEquals(0, quote.fullWeeks)
        assertEquals(1, quote.individualDays)
    }

    @Test
    fun `the edition price applies only when it is cheaper than the weeks`() {
        val open = FeriasCalendar.openDays(natal())
        assertTrue(FeriasPricing.quote(open, open, prices).fullEdition) // 130 < 70 + 70

        val dear = prices.copy(edition = BigDecimal("200"))
        val quote = FeriasPricing.quote(open, open, dear)
        assertFalse(quote.fullEdition)
        assertEquals(0, BigDecimal("140").compareTo(quote.total))
    }

    @Test
    fun `weeks are told apart across the turn of the year`() {
        val open = listOf(dec(28), dec(29), dec(30), dec(31), jan(4), jan(5))
        val quote = FeriasPricing.quote(open, listOf(dec(28), dec(29), dec(30), dec(31)), prices)

        assertEquals(1, quote.fullWeeks)
        assertEquals(0, BigDecimal("70").compareTo(quote.total))
    }
}
