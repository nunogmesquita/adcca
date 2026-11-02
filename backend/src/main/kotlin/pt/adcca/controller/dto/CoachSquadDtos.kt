package pt.adcca.controller.dto

import jakarta.validation.constraints.Max
import jakarta.validation.constraints.Min
import java.time.LocalDate
import java.util.UUID
import pt.adcca.model.enums.EmdStatus
import pt.adcca.model.enums.PlayerPosition

// --- Responses ---

data class SquadAthleteResponse(
    val athleteId: UUID,
    val name: String,
    val birthDate: String,
    val gender: String,
    val jerseyNumber: Int?,
    val position: PlayerPosition?,
    val photoUrl: String?,
    val height: Int?,
    val weight: Int?,
    /** The open injury, or null when available. */
    val injury: SquadInjuryResponse?,
    /** Without it only "unavailable" can be recorded, with no health detail. */
    val physicalConsent: Boolean,
    /** Null for sports without age rules. */
    val emd: EmdStatus?,
)

/** Without consent an injury says only that the athlete is unavailable. */
data class SquadInjuryResponse(
    val description: String?,
    val expectedReturn: LocalDate?,
    val stage: Int?,
)

// --- Requests ---

/** A player's number and position on the team; both may be cleared. */
data class UpdateRosterEntryRequest(
    @field:Min(0)
    @field:Max(MAX_JERSEY_NUMBER)
    val jerseyNumber: Int? = null,
    val position: PlayerPosition? = null,
)
