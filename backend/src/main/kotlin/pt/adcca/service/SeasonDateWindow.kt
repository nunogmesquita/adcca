package pt.adcca.service

import java.time.LocalDate
import java.time.Month
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages

/**
 * Resolves a sports-season name to its fixed financial window.
 *
 * A season named "YYYY/YYYY" (e.g. "2025/2026") owns the calendar window from
 * 1 September of the first year to 31 August of the second year. Every financial entry
 * is attributed to exactly one season purely by its date, independent of which season is
 * "active" — so a July or August 2026 entry belongs to season 2025/2026, even once
 * 2026/2027 is already the active enrolment season.
 *
 * Because consecutive seasons are contiguous (one ends 31 Aug, the next begins 1 Sept),
 * the mapping is an unambiguous partition of the calendar; this falls out of the
 * YYYY/YYYY naming convention with no stored dates required.
 */
object SeasonDateWindow {

    private val SEASON_NAME_REGEX = Regex("""(\d{4})/(\d{4})""")

    /**
     * @return the [startDate, endDate] window for [seasonName].
     * @throws BadRequestException if the name is not in the YYYY/YYYY format or the years are not consecutive.
     */
    fun resolve(seasonName: String): Pair<LocalDate, LocalDate> {
        val match = SEASON_NAME_REGEX.matchEntire(seasonName.trim())
            ?: throw BadRequestException(Messages.SEASON_INVALID_FORMAT)

        val firstYear = match.groupValues[1].toInt()
        val secondYear = match.groupValues[2].toInt()
        if (secondYear != firstYear + 1) {
            throw BadRequestException(Messages.SEASON_INVALID_FORMAT)
        }

        val start = LocalDate.of(firstYear, Month.SEPTEMBER, 1)
        val end = LocalDate.of(secondYear, Month.AUGUST, LAST_DAY_AUGUST)
        return start to end
    }

    private const val LAST_DAY_AUGUST = 31
}
