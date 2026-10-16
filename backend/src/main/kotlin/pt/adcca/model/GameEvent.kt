package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.Id
import jakarta.persistence.Table
import java.time.Instant
import java.util.UUID
import pt.adcca.model.enums.GameEventType

/**
 * One line of a game's live log. The id is made by the device that recorded it, so sending the
 * same line twice (after a dropped connection) is harmless.
 */
@Entity
@Table(name = "game_events")
class GameEvent(

    @Id
    @Column(updatable = false, nullable = false)
    var id: UUID,

    @Column(name = "event_id", nullable = false)
    var eventId: UUID,

    /** 1 or 2. */
    @Column(nullable = false)
    var half: Int,

    /** The clock of that half when it happened, in seconds. */
    @Column(nullable = false)
    var second: Int,

    /** Order of recording on the device; breaks ties within a second. */
    @Column(nullable = false)
    var seq: Long,

    /** US or THEM, for events that belong to a team. */
    @Column(length = 4)
    var team: String? = null,

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    var type: GameEventType,

    @Column(length = 20)
    var outcome: String? = null,

    /** The player the event is tied to; for a substitution, the one going out. */
    @Column(name = "athlete_id")
    var athleteId: UUID? = null,

    /** For a substitution, the one coming on. */
    @Column(name = "athlete_in_id")
    var athleteInId: UUID? = null,

    @Column(name = "recorded_at", nullable = false)
    var recordedAt: Instant,

    @Column(name = "device_id", length = 60)
    var deviceId: String? = null,

    @Column(name = "created_by")
    var createdBy: UUID? = null,

    @Column(name = "created_at", nullable = false)
    var createdAt: Instant = Instant.now(),
)
