package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.Table
import java.util.UUID

/**
 * How a player behaved in half a season, each trait from 1 to 5, rated by an admin for the FPF
 * certification. It follows the player and not the team, as players change teams mid-season.
 */
@Entity
@Table(name = "player_evaluations")
class PlayerEvaluation(

    @Column(name = "athlete_id", nullable = false)
    var athleteId: UUID,

    @Column(nullable = false, length = 20)
    var season: String,

    /** 1 or 2: the first or the second evaluation of the season. */
    @Column(nullable = false)
    var round: Int,

) : BaseEntity() {

    @Column var commitment: Int? = null

    @Column var respect: Int? = null

    @Column var teamwork: Int? = null

    @Column var autonomy: Int? = null

    /** Asked from Sub-15 up only. */
    @Column var performance: Int? = null

    @Column(length = 500)
    var comment: String? = null

    /** Every trait rated, and the performance too when [withPerformance]. */
    fun complete(withPerformance: Boolean): Boolean =
        listOf(commitment, respect, teamwork, autonomy).all { it != null } && (!withPerformance || performance != null)
}
