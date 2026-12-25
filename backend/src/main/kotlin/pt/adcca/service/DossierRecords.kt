package pt.adcca.service

import java.time.Instant
import java.time.LocalDate
import java.util.UUID
import org.springframework.stereotype.Component
import pt.adcca.controller.dto.DossierCheck
import pt.adcca.controller.dto.DossierPart
import pt.adcca.model.CallUp
import pt.adcca.model.GameHalfRating
import pt.adcca.model.SessionAttendance
import pt.adcca.model.Team
import pt.adcca.model.TeamEvent
import pt.adcca.model.TeamWeekPlan
import pt.adcca.model.UtPlan
import pt.adcca.model.enums.GameStatus
import pt.adcca.model.enums.TeamEventType
import pt.adcca.repository.CallUpRepository
import pt.adcca.repository.GameDetailsRepository
import pt.adcca.repository.GameHalfRatingRepository
import pt.adcca.repository.SessionAttendanceRepository
import pt.adcca.repository.TeamEventRepository
import pt.adcca.repository.TeamSeasonPlanRepository
import pt.adcca.repository.TeamWeekPlanRepository
import pt.adcca.repository.TrainingBlockRepository
import pt.adcca.repository.UtPlanRepository

/** What a team recorded in a season up to now, as its training dossier shows it. */
data class DossierRecords(
    val squad: List<UUID>,
    /** Trainings and games already over, the games that did not happen left out. */
    val trainings: List<TeamEvent>,
    val games: List<TeamEvent>,
    val plans: List<UtPlan>,
    val attendance: List<SessionAttendance>,
    val callUps: Map<UUID, CallUp>,
    val ratings: Map<UUID, List<GameHalfRating>>,
    /** What was written about each game in the plan of the week after it. */
    val gameNotes: Map<UUID, String>,
)

@Component
class DossierRecordsReader(
    private val squadService: CoachSquadService,
    private val eventRepository: TeamEventRepository,
    private val gameDetailsRepository: GameDetailsRepository,
    private val planRepository: UtPlanRepository,
    private val planSupport: UtPlanSupport,
    private val attendanceRepository: SessionAttendanceRepository,
    private val callUpRepository: CallUpRepository,
    private val ratingRepository: GameHalfRatingRepository,
    private val weekRepository: TeamWeekPlanRepository,
    private val seasonPlanRepository: TeamSeasonPlanRepository,
    private val blockRepository: TrainingBlockRepository,
    private val evaluations: PlayerEvaluationService,
) {

    fun read(team: Team, now: Instant): DossierRecords {
        val past = eventRepository.findByTeamIdOrderByStartsAt(team.id!!).filter { it.endsAt <= now }
        val trainings = past.filter { it.type == TeamEventType.TRAINING }
        val allGames = past.filter { it.type == TeamEventType.GAME }
        val off = gameDetailsRepository.findByEventIdIn(allGames.map { it.id!! })
            .filter { it.status != GameStatus.SCHEDULED }.map { it.eventId }.toSet()
        val games = allGames.filter { it.id !in off }
        val gameIds = games.map { it.id!! }
        val trainingIds = trainings.map { it.id!! }
        return DossierRecords(
            squad = squadService.activeSquad(team).map { it.athlete.id!! },
            trainings = trainings,
            games = games,
            plans = planRepository.findByEventIdIn(trainingIds),
            attendance = attendanceRepository.findByEventIdIn(trainingIds),
            callUps = callUpRepository.findByEventIdIn(gameIds).filter { it.players.isNotEmpty() }
                .associateBy { it.eventId },
            ratings = ratingRepository.findByEventIdIn(gameIds).filter { it.ratings.isNotEmpty() }
                .groupBy { it.eventId },
            gameNotes = notesByGame(games, weekRepository.findByTeamId(team.id!!)),
        )
    }

    /** How much of each part of the dossier is filled in. */
    fun checks(team: Team, records: DossierRecords): List<DossierCheck> {
        val season = seasonPlanRepository.findByTeamId(team.id!!)
        val blocks = blockRepository.findByTeamIdOrderByStartsOn(team.id!!)
        val weeksWithObjectives = weekRepository.findByTeamId(team.id!!)
            .filter { it.objectives.isNotEmpty() }.map { it.weekStart }.toSet()
        val trainingWeeks = records.trainings.map { mondayOf(it) }.toSet()
        val rated = evaluations.of(records.squad, team.activity.season)
        val withPerformance = PlayerEvaluationService.ratesPerformance(team)
        val behaviour = { round: Int ->
            records.squad.count { rated[it]?.get(round)?.complete(withPerformance) == true }
        }
        val contents = planSupport.contentsOf(records.plans.map { it.id!! })
        val withMaterials = records.plans.count { plan ->
            !plan.material.isNullOrBlank() || contents[plan.id].orEmpty().any { it.materials.isNotEmpty() }
        }
        val games = records.games.size
        val trainings = records.trainings.size
        return listOf(
            DossierCheck(DossierPart.BEHAVIOUR_1, behaviour(1), records.squad.size),
            DossierCheck(DossierPart.BEHAVIOUR_2, behaviour(2), records.squad.size),
            DossierCheck(DossierPart.OBJECTIVES, if (season?.objectives.isNullOrBlank()) 0 else 1, 1),
            DossierCheck(DossierPart.BLOCKS, if (blocks.isEmpty()) 0 else 1, 1),
            DossierCheck(DossierPart.WEEKS, trainingWeeks.count { it in weeksWithObjectives }, trainingWeeks.size),
            DossierCheck(DossierPart.SESSIONS, records.plans.size, trainings),
            DossierCheck(DossierPart.ATTENDANCE, records.attendance.map { it.eventId }.toSet().size, trainings),
            DossierCheck(DossierPart.CALL_UPS, records.callUps.size, games),
            DossierCheck(
                DossierPart.GAME_EVALUATIONS,
                records.games.count { it.id in records.ratings || it.id in records.gameNotes },
                games,
            ),
            DossierCheck(DossierPart.MATERIALS, withMaterials, records.plans.size),
        )
    }

    companion object {
        private const val DAYS_IN_WEEK = 7L

        /** Each week's notes are about the last game before its Monday, when that was in the week before. */
        fun notesByGame(games: List<TeamEvent>, weeks: List<TeamWeekPlan>): Map<UUID, String> =
            weeks.mapNotNull { week ->
                val notes = week.lastGameNotes?.ifBlank { null } ?: return@mapNotNull null
                val from = week.weekStart.minusDays(DAYS_IN_WEEK)
                games.filter { day(it) < week.weekStart && day(it) >= from }.maxByOrNull { it.startsAt }
                    ?.let { it.id!! to notes }
            }.toMap()

        fun day(event: TeamEvent): LocalDate = LocalDate.ofInstant(event.startsAt, CalendarRules.LISBON)

        fun mondayOf(event: TeamEvent): LocalDate =
            day(event).let { it.minusDays((it.dayOfWeek.value - 1).toLong()) }
    }
}
