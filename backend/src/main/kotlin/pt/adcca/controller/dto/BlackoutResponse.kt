package pt.adcca.controller.dto

import java.time.LocalDate
import java.util.UUID
import pt.adcca.model.SeasonBlackout
import pt.adcca.model.enums.BlackoutKind

data class BlackoutResponse(
    val id: UUID,
    val season: String,
    val kind: BlackoutKind,
    val name: String,
    val startDate: LocalDate,
    val endDate: LocalDate,
    /** Set when the blackout belongs to one team only. */
    val teamId: UUID?,
)

fun SeasonBlackout.toResponse() =
    BlackoutResponse(id!!, season, kind, name, startDate, endDate, teamId)
