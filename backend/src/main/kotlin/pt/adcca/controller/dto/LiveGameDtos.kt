package pt.adcca.controller.dto

import java.time.Instant
import java.util.UUID
import pt.adcca.model.GameEventDetails
import pt.adcca.model.enums.GameEventType

/** One line of the live log, as sent by a device and as read back. */
data class GameEventDto(
    /** Made by the device; sending a line again with the same id changes nothing. */
    val id: UUID? = null,
    val half: Int? = null,
    val second: Int? = null,
    val seq: Long? = null,
    /** US or THEM. */
    val team: String? = null,
    val type: GameEventType? = null,
    val outcome: String? = null,
    val athleteId: UUID? = null,
    val athleteInId: UUID? = null,
    val recordedAt: Instant? = null,
    val details: GameEventDetails? = null,
)

data class RecordingLockResponse(
    /** True when this device holds the lock and may send events. */
    val heldByYou: Boolean,
    /** Who is recording, when it is not this device. */
    val holderName: String?,
    val takenAt: Instant?,
    /** Nobody holds it (or the holder went quiet), so it can be taken. */
    val available: Boolean,
)

data class LiveGameResponse(
    val events: List<GameEventDto>,
    val lock: RecordingLockResponse,
)

data class TakeLockRequest(
    val deviceId: String? = null,
    /** "Assumir registo": take it from another device that is still active. */
    val takeOver: Boolean? = null,
)

data class SendGameEventsRequest(
    val deviceId: String? = null,
    val events: List<GameEventDto>? = null,
)

/** A line the server would not take, and why. The other lines of the batch went in. */
data class RefusedLineDto(val id: UUID, val message: String)

data class SendGameEventsResponse(val refused: List<RefusedLineDto>)
