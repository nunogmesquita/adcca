package pt.adcca.controller.dto

import jakarta.validation.constraints.Size
import java.time.LocalDate
import java.util.UUID

data class InjuryRequest(
    val startedOn: LocalDate? = null,
    /** Set when the injury is over; left out while it is open. */
    val endedOn: LocalDate? = null,
    @field:Size(max = 500)
    val description: String? = null,
    val expectedReturn: LocalDate? = null,
    @field:Size(max = 2000)
    val notes: String? = null,
)

data class InjuryResponse(
    val id: UUID,
    val startedOn: LocalDate,
    val endedOn: LocalDate?,
    val description: String?,
    val expectedReturn: LocalDate?,
    val notes: String?,
    val open: Boolean,
)
