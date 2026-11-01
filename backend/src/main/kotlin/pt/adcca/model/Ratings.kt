package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.Table
import java.util.UUID
import org.hibernate.annotations.JdbcTypeCode
import org.hibernate.type.SqlTypes

/** How far something was seen: the three answers the coaching courses use. */
enum class RatingValue { SIM, PARCIAL, NAO }

/** What a coach watches for in the team at the end of a half, beside the block's princípios. */
enum class TeamIndicator { SPACING, UNFORCED_ERRORS, PASSING }

/** A coach's view of one player on one princípio, in one of the season's rounds. */
@Entity
@Table(name = "player_principle_ratings")
class PlayerPrincipleRating(

    @Column(name = "team_id", nullable = false)
    var teamId: UUID,

    @Column(name = "athlete_id", nullable = false)
    var athleteId: UUID,

    @Column(nullable = false)
    var round: Int,

    @Column(name = "principle_code", nullable = false, length = 40)
    var principleCode: String,

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 8)
    var rating: RatingValue,

    @Column(name = "rated_by")
    var ratedBy: UUID? = null,

) : BaseEntity()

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
