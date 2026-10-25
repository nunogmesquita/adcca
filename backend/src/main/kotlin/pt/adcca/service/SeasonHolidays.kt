package pt.adcca.service

import java.time.LocalDate
import java.util.UUID
import pt.adcca.controller.dto.BlackoutResponse
import pt.adcca.model.enums.BlackoutKind

/** The national holidays of a season, from 1 September to 31 August. Nobody trains on them. */
object SeasonHolidays {

    private const val SEASON_FIRST_MONTH = 9

    /** Every holiday of [season] ("2026/2027") as a club-wide blackout with a stable id. */
    fun of(season: String): List<BlackoutResponse> {
        val first = CalendarRules.seasonStartYear(season)
        val from = LocalDate.of(first, SEASON_FIRST_MONTH, 1)
        val to = LocalDate.of(first + 1, SEASON_FIRST_MONTH, 1).minusDays(1)
        return (PortugueseHolidays.of(first) + PortugueseHolidays.of(first + 1))
            .filter { !it.date.isBefore(from) && !it.date.isAfter(to) }
            .map {
                BlackoutResponse(
                    id = UUID.nameUUIDFromBytes("holiday:${it.date}".toByteArray()),
                    season = season,
                    kind = BlackoutKind.HOLIDAY,
                    name = it.name,
                    startDate = it.date,
                    endDate = it.date,
                    teamId = null,
                )
            }
    }
}
