package pt.adcca.controller.dto

import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.NotNull
import jakarta.validation.constraints.Size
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

data class BlackoutRequest(
    @field:NotBlank
    @field:Size(max = 100)
    val name: String? = null,
    @field:NotNull
    val startDate: LocalDate? = null,
    @field:NotNull
    val endDate: LocalDate? = null,
    /** HOLIDAY or SCHOOL_BREAK; defaults to SCHOOL_BREAK. */
    val kind: BlackoutKind? = null,
)
