package pt.adcca.service

import java.util.UUID
import pt.adcca.controller.dto.BlackoutResponse
import pt.adcca.model.enums.BlackoutKind

/** The national holidays of a season, inside its [SeasonDateWindow] (1 Aug to 31 Jul). Nobody trains on them. */
object SeasonHolidays {

    /** Every holiday of [season] ("2026/2027") as a club-wide blackout with a stable id. */
    fun of(season: String): List<BlackoutResponse> {
        val first = CalendarRules.seasonStartYear(season)
        val from = SeasonDateWindow.START.atYear(first)
        val to = SeasonDateWindow.END.atYear(first + 1)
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
