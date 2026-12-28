package pt.adcca.controller.dto

import jakarta.validation.constraints.Max
import jakarta.validation.constraints.Min
import java.util.UUID
import pt.adcca.model.enums.EmdStatus
import pt.adcca.model.enums.Modelo2Status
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
    val injury: OpenInjuryResponse?,
    /** Null for sports without age rules. */
    val emd: EmdStatus?,
    /** Null for sports without a Modelo 2 (all but Futsal). */
    val modelo2: Modelo2Status? = null,
)

// --- Requests ---

/** A player's number and position on the team; both may be cleared. */
data class UpdateRosterEntryRequest(
    @field:Min(0)
    @field:Max(MAX_JERSEY_NUMBER)
    val jerseyNumber: Int? = null,
    val position: PlayerPosition? = null,
)
