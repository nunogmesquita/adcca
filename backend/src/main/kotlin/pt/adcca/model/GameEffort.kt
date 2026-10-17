package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Embeddable
import jakarta.persistence.EmbeddedId
import jakarta.persistence.Entity
import jakarta.persistence.Table
import java.io.Serializable
import java.time.Instant
import java.util.UUID

@Embeddable
data class GameEffortId(
    @Column(name = "event_id")
    var eventId: UUID = UUID.randomUUID(),
    @Column(name = "athlete_id")
    var athleteId: UUID = UUID.randomUUID(),
) : Serializable

/** How hard one player found a game, 0-10 (Borg CR-10). */
@Entity
@Table(name = "game_efforts")
class GameEffort(
    @EmbeddedId
    var id: GameEffortId,
    @Column(nullable = false)
    var rpe: Int,
    /** Minutes the player was on court, which makes the game's load effort times minutes. */
    @Column
    var minutes: Int? = null,
    @Column(name = "updated_by")
    var updatedBy: UUID? = null,
    @Column(name = "updated_at", nullable = false)
    var updatedAt: Instant = Instant.now(),
)
