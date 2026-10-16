package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.Table
import java.time.Instant
import java.util.UUID

/** Who is recording a game right now, and on which device. */
@Entity
@Table(name = "game_recording_locks")
class GameRecordingLock(

    @Column(name = "event_id", nullable = false, unique = true)
    var eventId: UUID,

    @Column(name = "coach_id", nullable = false)
    var coachId: UUID,

    @Column(name = "device_id", nullable = false, length = 60)
    var deviceId: String,

    @Column(name = "taken_at", nullable = false)
    var takenAt: Instant,

    @Column(name = "last_seen_at", nullable = false)
    var lastSeenAt: Instant,

) : BaseEntity()
