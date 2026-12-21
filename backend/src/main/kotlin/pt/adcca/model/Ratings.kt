package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.Table
import java.util.UUID
import org.hibernate.annotations.JdbcTypeCode
import org.hibernate.type.SqlTypes

/** How far something was seen: the three answers the coaching courses use. */
enum class RatingValue { SIM, PARCIAL, NAO }

/** What a coach watches for in the team at the end of a half, beside the block's princípios. */
enum class TeamIndicator { SPACING, UNFORCED_ERRORS, PASSING }

/** The team at the end of a half: an indicator or princípio code against its answer. */
@Entity
@Table(name = "game_half_ratings")
class GameHalfRating(

    @Column(name = "event_id", nullable = false)
    var eventId: UUID,

    @Column(nullable = false)
    var half: Int,

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(nullable = false, columnDefinition = "jsonb")
    var ratings: Map<String, RatingValue> = emptyMap(),

    @Column(name = "rated_by")
    var ratedBy: UUID? = null,

) : BaseEntity()
