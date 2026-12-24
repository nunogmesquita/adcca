package pt.adcca.controller.dto

import jakarta.validation.constraints.Size
import java.time.Instant
import java.time.LocalDate
import java.util.UUID
import pt.adcca.model.enums.EmdStatus
import pt.adcca.model.enums.Modelo2Status
import pt.adcca.model.enums.PlayerPosition

/** One athlete who can be called up: a squad member, or a guest already on the call-up. */
data class CallUpPlayerResponse(
    val athleteId: UUID,
    val name: String,
    val jerseyNumber: Int?,
    val position: PlayerPosition?,
    val birthYear: Int,
    val birthDate: LocalDate,
    val guest: Boolean,
    val called: Boolean,
    /** Not cleared to play after an injury: a warning, never a block. */
    val injured: Boolean,
    /** A warning, never a block. Null for sports without age rules. */
    val emd: EmdStatus?,
    /** A warning too; null for sports without a Modelo 2. */
    val modelo2: Modelo2Status? = null,
    /** For the printed call-up; null without a photo. */
    val photoUrl: String? = null,
)

data class CallUpResponse(
    val eventId: UUID,
    /** Null until the call-up has been saved once; send it back when saving. */
    val version: Long?,
    val maxPlayers: Int,
    val meetingTime: Instant?,
    val meetingPlace: String?,
    val kit: String?,
    val notes: String?,
    val players: List<CallUpPlayerResponse>,
    /** The team's WhatsApp group; null without one, or for a coach who only reads the team. */
    val whatsappGroupLink: String? = null,
)

data class CallUpPlayerRequest(val athleteId: UUID? = null, val guest: Boolean? = null)

data class SaveCallUpRequest(
    val version: Long? = null,
    val maxPlayers: Int? = null,
    val meetingTime: Instant? = null,
    @field:Size(max = 160)
    val meetingPlace: String? = null,
    @field:Size(max = 120)
    val kit: String? = null,
    @field:Size(max = 1000)
    val notes: String? = null,
    /** The athletes called up, squad members and guests. */
    val players: List<CallUpPlayerRequest>? = null,
)
