package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.ElementCollection
import jakarta.persistence.CollectionTable
import jakarta.persistence.Embeddable
import jakarta.persistence.Entity
import jakarta.persistence.FetchType
import jakarta.persistence.JoinColumn
import jakarta.persistence.Table
import jakarta.persistence.Version
import java.time.Instant
import java.util.UUID

/** One athlete called up for a game; a guest is not in the team's squad. */
@Embeddable
data class CalledUpPlayer(
    @Column(name = "athlete_id", nullable = false)
    var athleteId: UUID = UUID.randomUUID(),
    @Column(nullable = false)
    var guest: Boolean = false,
)

/** Who is called up for a game, and where and when they meet. */
@Entity
@Table(name = "call_ups")
class CallUp(

    @Column(name = "event_id", nullable = false, unique = true)
    var eventId: UUID,

    /** The usual size of a squad sheet; going over it warns but is allowed. */
    @Column(name = "max_players", nullable = false)
    var maxPlayers: Int = DEFAULT_MAX_PLAYERS,

    @Column(name = "meeting_time")
    var meetingTime: Instant? = null,

    @Column(name = "meeting_place", length = 160)
    var meetingPlace: String? = null,

    @Column(length = 120)
    var kit: String? = null,

    @Column(length = 1000)
    var notes: String? = null,

    @Column(name = "updated_by")
    var updatedBy: UUID? = null,

) : BaseEntity() {

    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "call_up_players", joinColumns = [JoinColumn(name = "call_up_id")])
    var players: MutableSet<CalledUpPlayer> = mutableSetOf()

    @Version
    @Column(nullable = false)
    var version: Long = 0

    companion object {
        const val DEFAULT_MAX_PLAYERS = 14
    }
}
