package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.Table
import java.util.UUID
import org.hibernate.annotations.JdbcTypeCode
import org.hibernate.type.SqlTypes
import pt.adcca.model.enums.AnalysisMode
import pt.adcca.model.enums.HomeAway

/** The points of one set, ours first. */
data class SetScore(val pointsFor: Int = 0, val pointsAgainst: Int = 0)

/** What a calendar event of type GAME adds: the opponent, the competition, the result... */
@Entity
@Table(name = "game_details")
class GameDetails(

    @Column(name = "event_id", nullable = false, unique = true)
    var eventId: UUID,

    @Enumerated(EnumType.STRING)
    @Column(name = "home_away", nullable = false, length = 4)
    var homeAway: HomeAway,

    @Column(nullable = false, length = 120)
    var opponent: String,

    @Column(length = 120)
    var competition: String? = null,

    /** False for a friendly. */
    @Column(nullable = false)
    var official: Boolean = true,

    @Column(length = 30)
    var serie: String? = null,

    /** The matchday ("jornada"). */
    @Column(length = 30)
    var round: String? = null,

    @Column(length = 160)
    var venue: String? = null,

    @Column(length = 160)
    var travel: String? = null,

    /** Null until the coach has said. */
    @Column(name = "trains_on_day")
    var trainsOnDay: Boolean? = null,

    @Column(length = 160)
    var meal: String? = null,

    @Column(name = "planned_tactic", length = 20)
    var plannedTactic: String? = null,

    /** Length of each half in minutes: 20, 25 or 30. */
    @Column(name = "half_minutes", nullable = false)
    var halfMinutes: Int = 25,

    @Enumerated(EnumType.STRING)
    @Column(name = "analysis_mode", nullable = false, length = 10)
    var analysisMode: AnalysisMode = AnalysisMode.SIMPLE,

    /** Whether the live game ties events to players. */
    @Column(name = "record_players", nullable = false)
    var recordPlayers: Boolean = true,

) : BaseEntity() {

    @Column(name = "goals_for")
    var goalsFor: Int? = null

    @Column(name = "goals_against")
    var goalsAgainst: Int? = null

    @Column(name = "extra_time_for")
    var extraTimeFor: Int? = null

    @Column(name = "extra_time_against")
    var extraTimeAgainst: Int? = null

    @Column(name = "penalties_for")
    var penaltiesFor: Int? = null

    @Column(name = "penalties_against")
    var penaltiesAgainst: Int? = null

    /** A volleyball result, set by set; [goalsFor] and [goalsAgainst] then hold the sets won. */
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "set_scores", columnDefinition = "jsonb")
    var setScores: List<SetScore>? = null

    /** Where the fixture came from, once it is synced from an outside source. */
    @Column(name = "external_source", length = 30)
    var externalSource: String? = null

    @Column(name = "external_id", length = 60)
    var externalId: String? = null
}
