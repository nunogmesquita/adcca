package pt.adcca.service

import java.time.DayOfWeek
import java.time.Duration
import java.time.Instant
import java.time.LocalDate
import java.time.temporal.TemporalAdjusters
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.AgendaGame
import pt.adcca.controller.dto.AgendaLive
import pt.adcca.controller.dto.AgendaOpponent
import pt.adcca.controller.dto.AgendaResponse
import pt.adcca.controller.dto.AgendaScore
import pt.adcca.controller.dto.GameState
import pt.adcca.model.GameDetails
import pt.adcca.model.GameEvent
import pt.adcca.model.Team
import pt.adcca.model.TeamEvent
import pt.adcca.model.enums.GameEventType
import pt.adcca.model.enums.GameStatus
import pt.adcca.model.enums.LiveState
import pt.adcca.model.enums.TeamEventType
import pt.adcca.repository.GameDetailsRepository
import pt.adcca.repository.GameEventRepository
import pt.adcca.repository.GameRecordingLockRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.TeamEventRepository
import pt.adcca.repository.TeamRepository
import pt.adcca.repository.findActiveName

/**
 * The public agenda: the Futsal and Voleibol games of the active season, week by week, with the
 * next game, what is left this week and the latest weekend's results. Weeks run Monday to Sunday,
 * Lisbon time.
 */
@Service
class AgendaService(
    private val seasonRepository: SeasonRepository,
    private val teamRepository: TeamRepository,
    private val eventRepository: TeamEventRepository,
    private val detailsRepository: GameDetailsRepository,
    private val gameEventRepository: GameEventRepository,
    private val lockRepository: GameRecordingLockRepository,
    private val clubService: OpponentClubService,
) {

    @Transactional(readOnly = true)
    fun agenda(week: LocalDate?, sport: String?, now: Instant = Instant.now()): AgendaResponse {
        val today = now.atZone(CalendarRules.LISBON).toLocalDate()
        val monday = seasonWeek(mondayOf(week ?: today), today)
        val teams = teams(sport)
        if (teams.isEmpty()) return empty(monday)

        // One read covers the weeks the page needs: back for results, ahead for the next game.
        val from = minOf(monday, mondayOf(today).minusWeeks(RESULTS_WEEKS_BACK))
        val to = maxOf(monday.plusWeeks(1), today.plusDays(LOOK_AHEAD_DAYS))
        val games = load(teams, from, to, now)

        val inWeek = games.filter { it.day in monday..sundayOf(monday) }.map { it.game }
        val (upcoming, upcomingFrom) = upcoming(games, today)
        val (results, resultsWeek) = results(games, today)
        val live = games.filter { it.game.state == GameState.LIVE }
        val next = games.firstOrNull { it.game.state == GameState.UPCOMING && it.on }
        val featured = live.firstOrNull()?.game ?: next?.game
        return AgendaResponse(
            weekStart = monday,
            weekEnd = sundayOf(monday),
            games = inWeek,
            upcoming = upcoming,
            upcomingFrom = upcomingFrom,
            results = results,
            resultsWeekStart = resultsWeek,
            featured = featured,
            anyLive = live.isNotEmpty(),
        )
    }

    /** The rest of this week; when nothing is left, the next day with games, flagged by its date. */
    private fun upcoming(games: List<Dated>, today: LocalDate): Pair<List<AgendaGame>, LocalDate?> {
        val sunday = sundayOf(mondayOf(today))
        val thisWeek = games.filter { it.day in today..sunday && it.game.state != GameState.FINISHED }
        if (thisWeek.isNotEmpty()) return thisWeek.map { it.game } to null
        val next = games.firstOrNull { it.day > sunday && it.on }?.day ?: return emptyList<AgendaGame>() to null
        return games.filter { it.day == next }.map { it.game } to next
    }

    /**
     * The week of the latest weekend: on a Saturday or Sunday, the weekend under way (games show as
     * they finish); on a weekday, the one just gone. A weekend without finished games looks further
     * back.
     */
    private fun results(games: List<Dated>, today: LocalDate): Pair<List<AgendaGame>, LocalDate?> {
        var sunday = today.with(TemporalAdjusters.nextOrSame(DayOfWeek.SUNDAY))
        if (today.dayOfWeek < DayOfWeek.SATURDAY) sunday = sunday.minusWeeks(1)
        repeat(RESULTS_WEEKS_BACK.toInt() + 1) {
            val monday = mondayOf(sunday)
            val finished = games.filter { it.day in monday..sunday && it.game.state == GameState.FINISHED }
            if (finished.isNotEmpty()) return finished.map { it.game } to monday
            sunday = sunday.minusWeeks(1)
        }
        return emptyList<AgendaGame>() to null
    }

    private fun load(teams: Map<UUID, Team>, from: LocalDate, to: LocalDate, now: Instant): List<Dated> {
        val events = eventRepository.findByTypeAndTeamIdInAndStartsAtGreaterThanEqualAndStartsAtLessThanOrderByStartsAt(
            TeamEventType.GAME,
            teams.keys,
            from.atStartOfDay(CalendarRules.LISBON).toInstant(),
            to.atStartOfDay(CalendarRules.LISBON).toInstant(),
        )
        val ids = events.mapNotNull { it.id }
        val details = detailsRepository.findByEventIdIn(ids).associateBy { it.eventId }
        val recording = lockRepository.findByEventIdIn(ids)
            .filter { Duration.between(it.lastSeenAt, now) < LIVE_FRESHNESS }
            .map { it.eventId }.toSet()
        val logs = gameEventRepository.findByEventIdIn(recording).groupBy { it.eventId }
        val crests = clubService.crestUrls(clubService.findAll(details.values.mapNotNull { it.opponentClubId }.toSet()))
        return events.mapNotNull { event ->
            val d = details[event.id] ?: return@mapNotNull null
            val team = teams.getValue(event.teamId)
            val live = logs[event.id]?.let(::liveOf) ?: d.inProgressScore()
            Dated(
                day = event.startsAt.atZone(CalendarRules.LISBON).toLocalDate(),
                on = d.status == GameStatus.SCHEDULED,
                game = toGame(event, d, team, crests[d.opponentClubId], live, now),
            )
        }
    }

    private fun toGame(
        event: TeamEvent,
        d: GameDetails,
        team: Team,
        crest: String?,
        live: AgendaLive?,
        now: Instant,
    ): AgendaGame {
        val score = d.goalsFor?.let {
            AgendaScore(
                goalsFor = it,
                goalsAgainst = d.goalsAgainst ?: 0,
                sets = d.setScores,
                extraTimeFor = d.extraTimeFor,
                extraTimeAgainst = d.extraTimeAgainst,
                penaltiesFor = d.penaltiesFor,
                penaltiesAgainst = d.penaltiesAgainst,
            )
        }
        val state = stateOf(event, d, score != null, live, now)
        return AgendaGame(
            id = event.id!!,
            sport = team.activity.sport,
            teamName = team.name,
            homeAway = d.homeAway,
            opponent = AgendaOpponent(d.opponent, OpponentClubService.initialsOf(d.opponent), crest),
            startsAt = event.startsAt,
            endsAt = event.endsAt,
            timeTbd = event.timeTbd,
            venue = d.venue,
            mapsLink = GameRules.mapsLink(d.venue, d.venueMapsUrl),
            status = d.status,
            official = d.official,
            competition = d.competition,
            round = d.round,
            state = state,
            score = score,
            live = live.takeIf { state == GameState.LIVE },
        )
    }

    /**
     * A game runs from its start to its end unless a score was saved or the live tool says it
     * finished; a game whose time is not known never runs and is over once its day is.
     */
    private fun stateOf(event: TeamEvent, d: GameDetails, scored: Boolean, live: AgendaLive?, now: Instant): GameState {
        val end = if (event.timeTbd) {
            event.startsAt.atZone(CalendarRules.LISBON).toLocalDate().plusDays(1)
                .atStartOfDay(CalendarRules.LISBON).toInstant()
        } else {
            event.endsAt
        }
        // A game still being recorded live reads as under way, its score with it, for at most
        // [LIVE_FOR] after kick-off: a coach who never ends it does not leave it running for good.
        val recording = d.liveState == LiveState.IN_PROGRESS && now < event.startsAt.plus(LIVE_FOR)
        return when {
            d.status != GameStatus.SCHEDULED -> if (now >= end) GameState.FINISHED else GameState.UPCOMING
            recording -> GameState.LIVE
            scored || now >= end -> GameState.FINISHED
            live != null || (!event.timeTbd && now >= event.startsAt) -> GameState.LIVE
            else -> GameState.UPCOMING
        }
    }

    /** The score the live record has written so far, for a game still being recorded. */
    private fun GameDetails.inProgressScore(): AgendaLive? =
        if (liveState == LiveState.IN_PROGRESS) AgendaLive(goalsFor ?: 0, goalsAgainst ?: 0, null) else null

    /** Goals by side, and the half under way, folded from the live log. */
    private fun liveOf(log: List<GameEvent>): AgendaLive {
        val goals = log.filter { it.type == GameEventType.GOAL }
        val half = log.filter { it.type == GameEventType.KICKOFF }.maxOfOrNull { it.half }
        return AgendaLive(goals.count { it.team == US }, goals.count { it.team == THEM }, half)
    }

    private fun teams(sport: String?): Map<UUID, Team> {
        val season = seasonRepository.findActiveName() ?: return emptyMap()
        val sports = AdminGamesService.GAME_SPORTS.filter {
            sport.isNullOrBlank() || it.equals(sport, ignoreCase = true)
        }
        return sports.flatMap { teamRepository.findBySeasonAndSport(season, it) }.associateBy { it.id!! }
    }

    /**
     * [monday] kept inside the season the public agenda shows: from the week of 1 September to the
     * week of 31 July. The season turns over on 1 August, so in August it is the season to come.
     */
    internal fun seasonWeek(monday: LocalDate, today: LocalDate): LocalDate {
        val startYear = SeasonDateWindow.startYearOf(today)
        val first = mondayOf(LocalDate.of(startYear, SEPTEMBER, 1))
        val last = mondayOf(LocalDate.of(startYear + 1, JULY, LAST_DAY_OF_JULY))
        return monday.coerceIn(first, last)
    }

    private fun mondayOf(day: LocalDate): LocalDate = day.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY))

    private fun sundayOf(monday: LocalDate): LocalDate = monday.with(TemporalAdjusters.nextOrSame(DayOfWeek.SUNDAY))

    private fun empty(monday: LocalDate) = AgendaResponse(
        weekStart = monday,
        weekEnd = sundayOf(monday),
        games = emptyList(),
        upcoming = emptyList(),
        upcomingFrom = null,
        results = emptyList(),
        resultsWeekStart = null,
        featured = null,
        anyLive = false,
    )

    /** A game of the read range with its Lisbon day; [on] is false for postponed or cancelled ones. */
    private data class Dated(val day: LocalDate, val on: Boolean, val game: AgendaGame)

    private companion object {
        const val RESULTS_WEEKS_BACK = 8L
        const val SEPTEMBER = 9
        const val JULY = 7
        const val LAST_DAY_OF_JULY = 31
        const val LOOK_AHEAD_DAYS = 90L
        val LIVE_FRESHNESS: Duration = Duration.ofMinutes(2)

        /** How long after kick-off a game still being recorded live reads as under way. */
        val LIVE_FOR: Duration = Duration.ofMinutes(150)
        const val US = "US"
        const val THEM = "THEM"
    }
}
