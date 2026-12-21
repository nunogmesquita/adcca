package pt.adcca.controller.dto

import jakarta.validation.constraints.Size
import java.time.Instant
import java.util.UUID
import pt.adcca.model.enums.HomeAway

data class GameEffortDto(val athleteId: UUID? = null, val rpe: Int? = null, val minutes: Int? = null)

data class GameEffortsResponse(val efforts: List<GameEffortDto>)

data class SaveGameEffortRequest(val efforts: List<GameEffortDto>? = null)

data class MediaLinkResponse(
    val id: UUID,
    val url: String,
    val label: String?,
    val kickoffOffsetSeconds: Int?,
)

data class MediaLinkRequest(
    @field:Size(max = 500)
    val url: String? = null,
    @field:Size(max = 120)
    val label: String? = null,
    val kickoffOffsetSeconds: Int? = null,
)

/** One played game's log, for season totals. */
/** A game's typed result and who took part, for the season of a team without live recording. */
data class SeasonGameResultResponse(
    val eventId: UUID,
    val startsAt: Instant,
    val opponent: String,
    val homeAway: HomeAway,
    val official: Boolean,
    val competitionId: UUID?,
    val result: GameResultDto,
    /** The squad players called up (guests left out). */
    val calledUp: List<UUID>,
    /** The called-up players with game minutes above zero. */
    val played: List<UUID>,
)

data class SeasonGameLogResponse(
    val eventId: UUID,
    val startsAt: Instant,
    val opponent: String,
    val halfMinutes: Int,
    val events: List<GameEventDto>,
    val official: Boolean = true,
    val competitionId: UUID? = null,
    /** Team totals corrected after the game, keyed "US.SHOTS". */
    val statOverrides: Map<String, Int> = emptyMap(),
)

/** Team totals corrected after the game, keyed "US.SHOTS", "THEM.FOULS"... */
data class StatOverridesDto(val overrides: Map<String, Int> = emptyMap())

/** A player hurt in a live game with no injury record from that day, and not waived. */
data class InjuryToRecordResponse(
    val eventId: UUID,
    val startsAt: Instant,
    val opponent: String,
    val athleteId: UUID,
    val athleteName: String,
    val half: Int,
    val second: Int,
)

/** One of the coach's teams on Início: its last game (or the one being played) and its next. */
data class TeamGamesOverviewResponse(
    val teamId: UUID,
    val teamName: String,
    val sport: String,
    val last: LastGameDto?,
    val next: NextGameDto?,
)

data class LastGameDto(
    val eventId: UUID,
    val startsAt: Instant,
    val opponent: String,
    val homeAway: pt.adcca.model.enums.HomeAway,
    val competition: String?,
    val round: String?,
    val goalsFor: Int?,
    val goalsAgainst: Int?,
    val setScores: List<pt.adcca.model.SetScore>?,
    val resultSource: pt.adcca.model.enums.ResultSource?,
    /** Recorded live right now: kicked off under 2h30 ago and not finished. */
    val inProgress: Boolean,
    /** Called-up players with no effort saved yet. */
    val effortsToFill: Int,
)

data class NextGameDto(
    val eventId: UUID,
    val startsAt: Instant,
    val opponent: String,
    val homeAway: pt.adcca.model.enums.HomeAway,
    val competition: String?,
    val round: String?,
    val venue: String?,
    /** Players on the call-up; 0 when it is still to make. */
    val calledUp: Int,
)
