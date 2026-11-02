package pt.adcca.service

import java.time.Duration
import java.time.Instant
import java.util.UUID
import kotlin.math.roundToInt
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.ClubBandRow
import pt.adcca.controller.dto.ClubViewResponse
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Athlete
import pt.adcca.model.SessionAttendance
import pt.adcca.model.Team
import pt.adcca.model.TeamEvent
import pt.adcca.model.enums.AgeBand
import pt.adcca.model.enums.TeamEventType
import pt.adcca.repository.AthleteInjuryRepository
import pt.adcca.repository.GameDetailsRepository
import pt.adcca.repository.GameEventRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.SessionAttendanceRepository
import pt.adcca.repository.TeamEventRepository
import pt.adcca.repository.TeamRepository
import pt.adcca.repository.UtPlanRepository

/**
 * The formation at club level, per escalão and for futsal only: who gets the minutes by birth quarter,
 * how often the 11+ is done, and the injury rate. Only aggregates leave here: a group too small to hide
 * someone in shows nothing.
 */
@Service
class ClubViewService(
    private val seasonRepository: SeasonRepository,
    private val teamRepository: TeamRepository,
    private val squadService: CoachSquadService,
    private val eventRepository: TeamEventRepository,
    private val attendanceRepository: SessionAttendanceRepository,
    private val gameDetailsRepository: GameDetailsRepository,
    private val gameEventRepository: GameEventRepository,
    private val planRepository: UtPlanRepository,
    private val injuryRepository: AthleteInjuryRepository,
) {

    @Transactional(readOnly = true)
    fun view(season: String?, now: Instant = Instant.now()): ClubViewResponse {
        val name = season ?: seasonRepository.findByIsActiveTrue().orElse(null)?.name
            ?: throw NotFoundException(Messages.SEASON_NOT_FOUND)
        val teams = teamRepository.findBySeasonAndSport(name, SportRules.FUTSAL)
            .mapNotNull { team -> AgeBand.ofLevel(team.activity.level)?.let { it to team } }
            .groupBy({ it.first }, { it.second })
        return ClubViewResponse(
            season = name,
            bands = teams.toSortedMap().map { (band, bandTeams) -> row(band, bandTeams, name, now) },
        )
    }

    private fun row(band: AgeBand, teams: List<Team>, season: String, now: Instant): ClubBandRow {
        val athletes = teams.flatMap { squadService.activeSquad(it) }.map { it.athlete }.distinctBy { it.id }
        val past = teams.flatMap { eventRepository.findByTeamIdOrderByStartsAt(it.id!!) }.filter { it.endsAt < now }
        val trainings = past.filter { it.type == TeamEventType.TRAINING }
        val gameSeconds = gameSeconds(past.filter { it.type == TeamEventType.GAME })
        val trainingMinutes = trainingMinutes(trainings)
        val hours = gameSeconds.values.sum() / SECONDS_PER_HOUR + trainingMinutes / MINUTES_PER_HOUR
        val logged = planRepository.findByEventIdIn(trainings.map { it.id!! }).count { it.prevention.level != null }
        return ClubBandRow(
            ageBand = band,
            level = band.level,
            athletes = athletes.size,
            minutesShare = quarterShares(athletes, gameSeconds),
            preventionPercent = percent(logged, trainings.size),
            injuriesPer1000h = injuryRate(athletes, season, hours),
        )
    }

    private fun gameSeconds(games: List<TeamEvent>): Map<UUID, Int> {
        val halves = gameDetailsRepository.findByEventIdIn(games.map { it.id!! }).associateBy { it.eventId }
        val totals = mutableMapOf<UUID, Int>()
        games.forEach { game ->
            val log = gameEventRepository.findByEventIdOrderByHalfAscSecondAscSeqAsc(game.id!!)
            GameMinutes.secondsPerAthlete(log, halves[game.id]?.halfMinutes ?: DEFAULT_HALF)
                .forEach { (athlete, seconds) -> totals.merge(athlete, seconds, Int::plus) }
        }
        return totals
    }

    private fun trainingMinutes(trainings: List<TeamEvent>): Double {
        val rows = attendanceRepository.findByEventIdIn(trainings.map { it.id!! })
        val length = trainings.associate { it.id to Duration.between(it.startsAt, it.endsAt).toMinutes().toInt() }
        return rows.filter { AttendanceRules.attended(it.status) }.sumOf { minutesOf(it, length).toDouble() }
    }

    private fun minutesOf(row: SessionAttendance, length: Map<UUID?, Int>): Int =
        row.minutes ?: length[row.eventId] ?: 0

    private fun quarterShares(athletes: List<Athlete>, gameSeconds: Map<UUID, Int>): List<Int>? {
        val quarters = athletes.associate { it.id!! to (it.birthDate.monthValue - 1) / MONTHS_PER_QUARTER }
        val perQuarter = IntArray(QUARTERS)
        gameSeconds.forEach { (athlete, seconds) -> quarters[athlete]?.let { perQuarter[it] += seconds } }
        val total = perQuarter.sum()
        if (athletes.size < MIN_ATHLETES || total == 0) return null
        return perQuarter.map { (it * PERCENT / total).roundToInt() }
    }

    private fun injuryRate(athletes: List<Athlete>, season: String, hours: Double): Double? {
        if (hours < MIN_HOURS || athletes.size < MIN_ATHLETES) return null
        val (start, end) = CalendarRules.defaultTrainingPeriod(season)
        val injuries = injuryRepository.findByAthleteIdIn(athletes.map { it.id!! })
            .count { !it.startedOn.isBefore(start) && !it.startedOn.isAfter(end) }
        return (injuries / hours * PER_HOURS * ROUNDING).roundToInt() / ROUNDING
    }

    private fun percent(part: Int, whole: Int): Int? =
        if (whole == 0) null else (part * PERCENT / whole).roundToInt()

    private companion object {
        const val MIN_ATHLETES = 5
        const val MIN_HOURS = 1000.0
        const val DEFAULT_HALF = 25
        const val QUARTERS = 4
        const val MONTHS_PER_QUARTER = 3
        const val SECONDS_PER_HOUR = 3600.0
        const val MINUTES_PER_HOUR = 60.0
        const val PERCENT = 100.0
        const val PER_HOURS = 1000.0
        const val ROUNDING = 10.0
    }
}
