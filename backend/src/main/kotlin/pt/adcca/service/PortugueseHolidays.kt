@file:Suppress("MagicNumber")

package pt.adcca.service

import java.time.LocalDate

/** A named day off. */
data class Holiday(val date: LocalDate, val name: String)

/** The national holidays of a calendar year, including those that move with Easter. */
object PortugueseHolidays {

    private const val CARNIVAL_BEFORE_EASTER = 47L
    private const val GOOD_FRIDAY_BEFORE_EASTER = 2L
    private const val CORPUS_CHRISTI_AFTER_EASTER = 60L

    fun of(year: Int): List<Holiday> {
        val easter = easter(year)
        return listOf(
            Holiday(LocalDate.of(year, 1, 1), "Ano Novo"),
            Holiday(easter.minusDays(CARNIVAL_BEFORE_EASTER), "Carnaval"),
            Holiday(easter.minusDays(GOOD_FRIDAY_BEFORE_EASTER), "Sexta-feira Santa"),
            Holiday(easter, "Páscoa"),
            Holiday(LocalDate.of(year, 4, 25), "Dia da Liberdade"),
            Holiday(LocalDate.of(year, 5, 1), "Dia do Trabalhador"),
            Holiday(easter.plusDays(CORPUS_CHRISTI_AFTER_EASTER), "Corpo de Deus"),
            Holiday(LocalDate.of(year, 6, 10), "Dia de Portugal"),
            Holiday(LocalDate.of(year, 8, 15), "Assunção de Nossa Senhora"),
            Holiday(LocalDate.of(year, 10, 5), "Implantação da República"),
            Holiday(LocalDate.of(year, 11, 1), "Todos os Santos"),
            Holiday(LocalDate.of(year, 12, 1), "Restauração da Independência"),
            Holiday(LocalDate.of(year, 12, 8), "Imaculada Conceição"),
            Holiday(LocalDate.of(year, 12, 25), "Natal"),
        ).sortedBy { it.date }
    }

    /** Easter Sunday by the anonymous Gregorian algorithm (Meeus/Jones/Butcher). */
    fun easter(year: Int): LocalDate {
        val a = year % 19
        val b = year / 100
        val c = year % 100
        val d = b / 4
        val e = b % 4
        val f = (b + 8) / 25
        val g = (b - f + 1) / 3
        val h = (19 * a + b - d - g + 15) % 30
        val i = c / 4
        val k = c % 4
        val l = (32 + 2 * e + 2 * i - h - k) % 7
        val m = (a + 11 * h + 22 * l) / 451
        val month = (h + l - 7 * m + 114) / 31
        val day = (h + l - 7 * m + 114) % 31 + 1
        return LocalDate.of(year, month, day)
    }
}
