package pt.adcca.controller.dto

import jakarta.validation.constraints.Size
import java.time.Instant
import java.util.UUID

data class GameEffortDto(val athleteId: UUID? = null, val rpe: Int? = null, val minutes: Int? = null)

/** The game's efforts, and the called-up players whose effort may not be recorded. */
data class GameEffortsResponse(val efforts: List<GameEffortDto>, val withoutConsent: List<UUID>)

data class SaveGameEffortRequest(val efforts: List<GameEffortDto>? = null)

data class MediaLinkResponse(
    val id: UUID,
    val url: String,
    val label: String?,
    val kickoffOffsetSeconds: Int?,
)

data class MediaLinkRequest(
    @field:Size(max = 500)
    val url: String? = null,
    @field:Size(max = 120)
    val label: String? = null,
    val kickoffOffsetSeconds: Int? = null,
)

/** One played game's log, for season totals. */
data class SeasonGameLogResponse(
    val eventId: UUID,
    val startsAt: Instant,
    val opponent: String,
    val halfMinutes: Int,
    val events: List<GameEventDto>,
)
