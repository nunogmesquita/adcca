package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.Table
import java.util.UUID
import org.hibernate.annotations.JdbcTypeCode
import org.hibernate.type.SqlTypes
import pt.adcca.model.enums.GameStatus
import pt.adcca.model.enums.HomeAway
import pt.adcca.model.enums.LiveState
import pt.adcca.model.enums.ResultSource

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

    /** The opponent's name, a copy of [opponentClubId]'s kept in step on renames and merges. */
    @Column(nullable = false, length = 120)
    var opponent: String,

    /** The club played; every game saved through the API has one. */
    @Column(name = "opponent_club_id")
    var opponentClubId: UUID? = null,

    /** The competition's name, a copy of [competitionId]'s kept in step on renames, or typed for a one-off. */
    @Column(length = 120)
    var competition: String? = null,

    /** The team's competition entry this official game belongs to; null for a friendly or a one-off. */
    @Column(name = "competition_id")
    var competitionId: UUID? = null,

    /** False for a friendly. */
    @Column(nullable = false)
    var official: Boolean = true,

    /** The phase or série of [competition]. */
    @Column(length = 60)
    var serie: String? = null,

    /** The matchday ("jornada"). */
    @Column(length = 30)
    var round: String? = null,

    @Column(length = 160)
    var venue: String? = null,

    /** A Google Maps link to [venue]; null falls back to a search for the venue's name. */
    @Column(name = "venue_maps_url", length = 500)
    var venueMapsUrl: String? = null,

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    var status: GameStatus = GameStatus.SCHEDULED,

    /** Length of each half in minutes: 20, 25 or 30. */
    @Column(name = "half_minutes", nullable = false)
    var halfMinutes: Int = 25,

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

    /** Where [goalsFor] and [goalsAgainst] came from; null while there is no result. */
    @Enumerated(EnumType.STRING)
    @Column(name = "result_source", length = 10)
    var resultSource: ResultSource? = null

    @Enumerated(EnumType.STRING)
    @Column(name = "live_state", nullable = false, length = 12)
    var liveState: LiveState = LiveState.NONE

    /** Team totals corrected after the game, keyed "US.SHOTS"; they replace what the live record counted. */
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "stat_overrides", columnDefinition = "jsonb", nullable = false)
    var statOverrides: Map<String, Int> = emptyMap()

    /** Players hurt in this game whose injury the coach chose not to record. */
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "injuries_waived", columnDefinition = "jsonb", nullable = false)
    var injuriesWaived: List<UUID> = emptyList()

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
