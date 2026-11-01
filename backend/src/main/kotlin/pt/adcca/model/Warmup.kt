package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.Table
import jakarta.persistence.Version
import java.util.UUID
import org.hibernate.annotations.JdbcTypeCode
import org.hibernate.type.SqlTypes

/** A timed block of a warm-up: free text, or a copy of a library exercise. */
data class WarmupBlock(
    val title: String = "",
    val text: String? = null,
    val minutes: Int = 1,
    /** The library exercise it was copied from. */
    val sourceExerciseId: UUID? = null,
    /** The goalkeepers and the team do this block together. */
    val joined: Boolean = false,
)

/** The two parallel tracks of a warm-up. */
data class WarmupContent(
    val field: List<WarmupBlock> = emptyList(),
    val goalkeeper: List<WarmupBlock> = emptyList(),
)

@Entity
@Table(name = "team_warmups")
class TeamWarmup(

    @Column(name = "team_id", nullable = false)
    var teamId: UUID,

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(nullable = false, columnDefinition = "jsonb")
    var content: WarmupContent,

    /** Set when this is one game's own version; null for the team's. */
    @Column(name = "event_id")
    var eventId: UUID? = null,

    @Column(name = "updated_by")
    var updatedBy: UUID? = null,

) : BaseEntity() {

    /** Two coaches saving the same warm-up: the second is refused instead of overwriting. */
    @Version
    @Column(nullable = false)
    var version: Long = 0
}
