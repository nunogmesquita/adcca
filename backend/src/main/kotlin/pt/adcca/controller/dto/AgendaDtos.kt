package pt.adcca.controller.dto

import java.time.Instant
import java.time.LocalDate
import java.util.UUID
import pt.adcca.model.SetScore
import pt.adcca.model.enums.GameStatus
import pt.adcca.model.enums.HomeAway

/** Where a game stands right now, for the public agenda. */
enum class GameState { UPCOMING, LIVE, FINISHED }

data class AgendaOpponent(val name: String, val initials: String, val crestUrl: String?)

/** Extra time and penalties are null unless the game went to them. */
data class AgendaScore(
    val goalsFor: Int,
    val goalsAgainst: Int,
    val sets: List<SetScore>?,
    val extraTimeFor: Int? = null,
    val extraTimeAgainst: Int? = null,
    val penaltiesFor: Int? = null,
    val penaltiesAgainst: Int? = null,
)

/** The live score from the futsal live-game tool, while someone is recording the game. */
data class AgendaLive(val goalsFor: Int, val goalsAgainst: Int, val half: Int?)

/** One game as the public sees it: no players, notes or call-ups. */
data class AgendaGame(
    val id: UUID,
    val sport: String,
    val teamName: String,
    val homeAway: HomeAway,
    val opponent: AgendaOpponent,
    val startsAt: Instant,
    val endsAt: Instant,
    val timeTbd: Boolean,
    val venue: String?,
    val mapsLink: String?,
    val status: GameStatus,
    val official: Boolean,
    val competition: String?,
    val round: String?,
    val state: GameState,
    /** The saved result; null until someone types it. */
    val score: AgendaScore?,
    /** Present only while the live-game tool is recording this game. */
    val live: AgendaLive?,
)

data class AgendaResponse(
    /** The Monday of the week asked for. */
    val weekStart: LocalDate,
    val weekEnd: LocalDate,
    /** Every game of that week, in date order. */
    val games: List<AgendaGame>,
    /** What is still to come this week; on a week without games, the next day that has some. */
    val upcoming: List<AgendaGame>,
    /** Set when [upcoming] falls forward to a later day than this week. */
    val upcomingFrom: LocalDate?,
    /** The games of the latest weekend that has finished games, Monday to Sunday of its week. */
    val results: List<AgendaGame>,
    val resultsWeekStart: LocalDate?,
    /** A running game, else the next one. */
    val featured: AgendaGame?,
    val anyLive: Boolean,
)
