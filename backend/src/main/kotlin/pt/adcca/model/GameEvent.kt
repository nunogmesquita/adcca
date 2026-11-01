package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.Id
import jakarta.persistence.Table
import java.time.Instant
import java.util.UUID
import org.hibernate.annotations.JdbcTypeCode
import org.hibernate.type.SqlTypes
import pt.adcca.model.enums.GameEventType

/** The detail of a line, whatever its type needs. Zones are the 12 of the court, attacking left to right. */
data class GameEventDetails(
    /** On a STARTER or SUBSTITUTION: this player is in goal. */
    val goalkeeper: Boolean? = null,
    val assistId: UUID? = null,
    val tactic: String? = null,
    val zone: Int? = null,
    val endZone: Int? = null,
    /** How a possession began, such as INTERCECAO. */
    val origin: String? = null,
    /** The moment a possession or set piece was in. */
    val moment: String? = null,
    /** Band of passes in a possession: 0, 1-2, 3-5 or 6+. */
    val passes: String? = null,
    /** On a goal against: the princípio that failed. */
    val principle: String? = null,
    /** On a set piece: whether it ended in a shot or goal. */
    val success: Boolean? = null,
)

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

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(nullable = false, columnDefinition = "jsonb")
    var details: GameEventDetails = GameEventDetails(),

    @Column(name = "recorded_at", nullable = false)
    var recordedAt: Instant,

    @Column(name = "device_id", length = 60)
    var deviceId: String? = null,

    @Column(name = "created_by")
    var createdBy: UUID? = null,

    @Column(name = "created_at", nullable = false)
    var createdAt: Instant = Instant.now(),
)
