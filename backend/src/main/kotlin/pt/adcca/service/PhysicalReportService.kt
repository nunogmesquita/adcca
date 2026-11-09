package pt.adcca.service

import java.time.Duration
import java.time.LocalDate
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.AttendanceStatsResponse
import pt.adcca.controller.dto.LoadStatsResponse
import pt.adcca.controller.dto.MetricPointResponse
import pt.adcca.controller.dto.MetricSeriesResponse
import pt.adcca.controller.dto.PhysicalReportResponse
import pt.adcca.controller.dto.SessionPointResponse
import pt.adcca.controller.dto.WeekLoadResponse
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.TeamEvent
import pt.adcca.repository.AssessmentRepository
import pt.adcca.repository.AssessmentValueRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.GameEffortRepository
import pt.adcca.repository.MetricDefinitionRepository
import pt.adcca.repository.SessionAttendanceRepository
import pt.adcca.repository.TeamEventRepository
import pt.adcca.repository.TeamRepository

/**
 * One athlete's physical report: attendance, training and game load with its indicators, the check-in
 * and test results, and injuries. It joins every team and season the athlete took part in, limited to
 * the seasons the viewer may see, and is locked until the guardian has declared consent.
 */
@Service
class PhysicalReportService(
    private val athleteRepository: AthleteRepository,
    private val consentService: PhysicalConsentService,
    private val attendanceRepository: SessionAttendanceRepository,
    private val effortRepository: GameEffortRepository,
    private val eventRepository: TeamEventRepository,
    private val teamRepository: TeamRepository,
    private val assessmentRepository: AssessmentRepository,
    private val valueRepository: AssessmentValueRepository,
    private val metricRepository: MetricDefinitionRepository,
    private val injuryService: InjuryService,
) {

    @Transactional(readOnly = true)
    fun report(
        athleteId: UUID,
        scope: HistoryScope,
        today: LocalDate = LocalDate.now(CalendarRules.LISBON),
    ): PhysicalReportResponse {
        val athlete = athleteRepository.findById(athleteId)
            .orElseThrow { NotFoundException(Messages.ATHLETE_NOT_FOUND.format(athleteId)) }
        if (!consentService.granted(athleteId)) return locked(athleteId, athlete.name, scope)

        val seasonOf = seasonsOfTeams(athleteId)
        val points = sessionPoints(athleteId, scope, seasonOf)
        val daily = PhysicalLoad.daily(points.mapNotNull { p -> p.load?.let { p.date to it } })
        val weekLoad = PhysicalLoad.weekLoad(daily, today)
        val monotony = PhysicalLoad.monotony(daily, today)

        return PhysicalReportResponse(
            athleteId = athleteId,
            name = athlete.name,
            consent = true,
            allSeasons = scope.allSeasons,
            attendance = attendance(athleteId, scope, seasonOf),
            load = LoadStatsResponse(
                weekLoad = weekLoad,
                weekChangePercent = PhysicalLoad.weekChangePercent(daily, today),
                monotony = monotony,
                strain = PhysicalLoad.strain(weekLoad, monotony),
                weeks = PhysicalLoad.weekly(daily, today, WEEKS_SHOWN).map { WeekLoadResponse(it.weekStart, it.load) },
            ).takeIf { showsLoad(seasonOf) },
            sessions = points.sortedBy { it.date },
            metrics = metrics(athleteId, scope),
            injuries = if (scope.allSeasons) injuryService.list(athleteId) else emptyList(),
            sports = latestSports(athleteId),
        )
    }

    private fun latestSports(athleteId: UUID): List<String> {
        val teams = teamRepository.findByAthleteId(athleteId)
        val latest = teams.maxOfOrNull { it.activity.season } ?: return emptyList()
        return teams.filter { it.activity.season == latest }.map { it.activity.sport }.distinct().sorted()
    }

    /** Load numbers follow the athlete's latest team. */
    private fun showsLoad(seasonOf: Map<UUID, String>): Boolean {
        val latest = teamRepository.findAllById(seasonOf.keys).maxByOrNull { it.activity.season }
        return latest?.let { TeamFeatures.of(it).loadNumbers } ?: true
    }

    private fun locked(athleteId: UUID, name: String, scope: HistoryScope) = PhysicalReportResponse(
        athleteId, name, false, scope.allSeasons, null, null, emptyList(), emptyList(), emptyList(),
    )

    /** The season of each team the athlete's sessions, games and tests belong to. */
    private fun seasonsOfTeams(athleteId: UUID): Map<UUID, String> {
        val eventIds = attendanceRepository.findByAthleteId(athleteId).map { it.eventId } +
            effortRepository.findByIdAthleteId(athleteId).map { it.id.eventId }
        val teamIds = eventRepository.findAllById(eventIds).map { it.teamId } +
            valueRepository.findByIdAthleteId(athleteId).map { it.id.assessmentId }.let { ids ->
                assessmentRepository.findAllById(ids).map { it.teamId }
            }
        return teamRepository.findAllById(teamIds.toSet()).associate { it.id!! to it.activity.season }
    }

    private fun attendance(athleteId: UUID, scope: HistoryScope, seasonOf: Map<UUID, String>): AttendanceStatsResponse {
        val rows = attendanceRepository.findByAthleteId(athleteId).filter { !it.guest }
        val events = eventRepository.findAllById(rows.map { it.eventId }).associateBy { it.id }
        val mine = rows.filter { row -> events[row.eventId]?.let { inScope(it, scope, seasonOf) } == true }
        val attended = mine.count { AttendanceRules.attended(it.status) }
        return AttendanceStatsResponse(mine.size, attended, AttendanceRules.percent(mine.size, attended))
    }

    /** Every training with an effort score and every game with one, as a point of load. */
    private fun sessionPoints(
        athleteId: UUID,
        scope: HistoryScope,
        seasonOf: Map<UUID, String>,
    ): List<SessionPointResponse> {
        val rows = attendanceRepository.findByAthleteId(athleteId).filter { it.status.trained }
        val efforts = effortRepository.findByIdAthleteId(athleteId)
        val events = eventRepository.findAllById(rows.map { it.eventId } + efforts.map { it.id.eventId })
            .associateBy { it.id }
            .filterValues { inScope(it, scope, seasonOf) }

        val trainings = rows.mapNotNull { row ->
            val event = events[row.eventId] ?: return@mapNotNull null
            val minutes = row.minutes ?: Duration.between(event.startsAt, event.endsAt).toMinutes().toInt()
            SessionPointResponse(
                date = event.startsAt.atZone(CalendarRules.LISBON).toLocalDate(),
                kind = TRAINING,
                rpe = row.rpe,
                minutes = minutes,
                load = AttendanceRules.load(row.rpe, minutes),
                hooper = hooper(row.sleep, row.fatigue, row.stress, row.soreness),
            )
        }
        val games = efforts.mapNotNull { effort ->
            val event = events[effort.id.eventId] ?: return@mapNotNull null
            SessionPointResponse(
                date = event.startsAt.atZone(CalendarRules.LISBON).toLocalDate(),
                kind = GAME,
                rpe = effort.rpe,
                minutes = effort.minutes,
                load = effort.minutes?.let { AttendanceRules.load(effort.rpe, it) },
                hooper = null,
            )
        }
        return trainings + games
    }

    private fun hooper(vararg parts: Int?): Int? = if (parts.any { it == null }) null else parts.sumOf { it!! }

    private fun metrics(athleteId: UUID, scope: HistoryScope): List<MetricSeriesResponse> {
        val values = valueRepository.findByIdAthleteId(athleteId)
        if (values.isEmpty()) return emptyList()
        val assessments = assessmentRepository.findAllById(
            values.map { it.id.assessmentId }.toSet(),
        ).associateBy { it.id }
        val seasons = teamRepository.findAllById(assessments.values.map { it.teamId }.toSet())
            .associate { it.id!! to it.activity.season }
        val definitions = metricRepository.findAllById(values.map { it.id.metricId }.toSet()).associateBy { it.id }
        return values
            .filter { v -> assessments[v.id.assessmentId]?.let { scope.allows(seasons[it.teamId].orEmpty()) } == true }
            .groupBy { it.id.metricId }
            .mapNotNull { (metricId, group) ->
                val definition = definitions[metricId] ?: return@mapNotNull null
                MetricSeriesResponse(
                    metricId = metricId,
                    name = definition.name,
                    unit = definition.unit,
                    higherIsBetter = definition.higherIsBetter,
                    points = group
                        .map { MetricPointResponse(assessments.getValue(it.id.assessmentId).assessedOn, it.value) }
                        .sortedBy { it.date },
                )
            }
            .sortedBy { it.name }
    }

    private fun inScope(event: TeamEvent, scope: HistoryScope, seasonOf: Map<UUID, String>): Boolean =
        scope.allows(seasonOf[event.teamId].orEmpty())

    private companion object {
        const val WEEKS_SHOWN = 8
        const val TRAINING = "TRAINING"
        const val GAME = "GAME"
    }
}
