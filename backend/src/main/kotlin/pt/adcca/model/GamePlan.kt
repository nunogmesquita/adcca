package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.Table
import jakarta.persistence.Version
import java.util.UUID
import org.hibernate.annotations.JdbcTypeCode
import org.hibernate.type.SqlTypes

/** A move in a game's plan, with what the coach wants to say about it for this game. */
data class GamePlanMove(
    val moveId: UUID? = null,
    val note: String? = null,
    /** The move as it was at kickoff; null before, when the plan follows the library. */
    val frozen: MoveContent? = null,
)

@Entity
@Table(name = "game_plans")
class GamePlan(

    @Column(name = "event_id", nullable = false)
    var eventId: UUID,

    @Column(name = "opponent_note", columnDefinition = "text")
    var opponentNote: String? = null,

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb", nullable = false)
    var moves: List<GamePlanMove> = emptyList(),

    /** Set once the game has started and every move holds its own copy. */
    @Column(name = "kicked_off", nullable = false)
    var kickedOff: Boolean = false,

    @Column(name = "updated_by")
    var updatedBy: UUID? = null,

) : BaseEntity() {

    /** Two coaches saving the same plan: the second is refused instead of overwriting. */
    @Version
    @Column(nullable = false)
    var version: Long = 0
}
