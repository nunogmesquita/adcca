package pt.adcca.service

import java.math.BigDecimal
import java.math.RoundingMode
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.FitnessMetricEvolution
import pt.adcca.controller.dto.FitnessPlayerEvolution
import pt.adcca.controller.dto.FitnessPoint
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Assessment
import pt.adcca.model.AssessmentValue
import pt.adcca.model.MetricDefinition
import pt.adcca.model.Team
import pt.adcca.model.enums.EntityType
import pt.adcca.model.enums.TestWindow
import pt.adcca.repository.AssessmentRepository
import pt.adcca.repository.AssessmentValueRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.MetricDefinitionRepository
import pt.adcca.repository.TeamRepository

/**
 * A team's testing sessions over the season, test by test: each player against themselves, judged
 * against the test's noise, with where the last result sits among the club's players of the same
 * escalão and season. A retest only measures noise, so it is not a point of anyone's evolution.
 */
@Service
class FitnessEvolutionService(
    private val coachTeamAccess: CoachTeamAccess,
    private val teamRepository: TeamRepository,
    private val assessmentRepository: AssessmentRepository,
    private val valueRepository: AssessmentValueRepository,
    private val metricRepository: MetricDefinitionRepository,
    private val athleteRepository: AthleteRepository,
    private val documentService: DocumentService,
) {

    @Transactional(readOnly = true)
    fun of(teamId: UUID, coachId: UUID): List<FitnessMetricEvolution> {
        val team = teamRepository.findByIdWithDetails(teamId)
            ?: throw NotFoundException(Messages.TEAM_NOT_FOUND.format(teamId))
        coachTeamAccess.requireFeature(team, coachId, Feature.PHYSICAL, TeamAccess.READ)
        val sessions = assessmentRepository.findByTeamIdOrderByAssessedOnDesc(teamId)
            .filter { it.retestOf == null }.sortedBy { it.assessedOn }
        val bySession = valueRepository.findByIdAssessmentIdIn(sessions.map { it.id!! }).groupBy { it.id.assessmentId }
        val results = sessions.map { it to bySession[it.id].orEmpty() }
        val values = results.flatMap { it.second }
        val athleteIds = values.map { it.id.athleteId }.distinct()
        val club = Club(
            names = athleteRepository.findAllById(athleteIds).associate { it.id!! to it.name },
            photos = documentService.getPhotoUrls(EntityType.ATHLETE, athleteIds),
            peers = sessions.map { it.window }.distinct().associateWith { clubResults(team, it) },
        )
        val metricIds = values.map { it.id.metricId }.toSet()
        val errors = typicalErrors(teamId, metricIds)
        return metricRepository.findAllById(metricIds).sortedBy { it.name }.map { metric ->
            val own = results.mapNotNull { (session, all) ->
                all.filter { it.id.metricId == metric.id }.ifEmpty { null }?.let { session to it }
            }
            evolution(metric, own, errors[metric.id], club)
        }
    }

    private fun evolution(
        metric: MetricDefinition,
        sessions: List<Pair<Assessment, List<AssessmentValue>>>,
        typicalError: Double?,
        club: Club,
    ): FitnessMetricEvolution {
        val byAthlete = sessions
            .flatMap { (session, values) -> values.map { it.id.athleteId to (session to it.value) } }
            .groupBy({ it.first }, { it.second })
        val swc = FitnessStats.smallestWorthwhileChange(byAthlete.values.map { it.first().second.toDouble() })
        val players = byAthlete.map { (id, results) ->
            val (lastSession, last) = results.last()
            val change = if (results.size > 1) last - results.first().second else null
            FitnessPlayerEvolution(
                athleteId = id,
                name = club.names[id].orEmpty(),
                photoUrl = club.photos[id],
                points = results.map { (session, value) -> FitnessPoint(session.assessedOn, value) },
                change = change,
                verdict = change?.let { FitnessStats.verdict(it.toDouble(), swc, typicalError, metric.higherIsBetter) },
                percentile = FitnessStats.percentile(
                    last.toDouble(),
                    club.peers[lastSession.window]?.get(metric.id).orEmpty(),
                    metric.higherIsBetter,
                ),
            )
        }
        return FitnessMetricEvolution(
            metricId = metric.id!!,
            code = metric.code,
            name = metric.name,
            unit = metric.unit,
            higherIsBetter = metric.higherIsBetter,
            typicalError = typicalError,
            protocolChanged = sessions.mapNotNull { it.first.protocol }.distinct().size > 1,
            averages = sessions.map { (session, values) -> FitnessPoint(session.assessedOn, average(values)) },
            players = players.sortedBy { it.name },
        )
    }

    private fun average(values: List<AssessmentValue>): BigDecimal =
        values.sumOf { it.value }.divide(values.size.toBigDecimal(), DECIMALS, RoundingMode.HALF_UP)

    /** Each test's noise from the team's most recent retest of it. */
    private fun typicalErrors(teamId: UUID, metricIds: Set<UUID>): Map<UUID, Double> {
        val retests = assessmentRepository.findByTeamIdOrderByAssessedOnDesc(teamId).filter { it.retestOf != null }
        val values = valueRepository.findByIdAssessmentIdIn(retests.flatMap { listOf(it.id!!, it.retestOf!!) })
            .groupBy { it.id.assessmentId }
        return metricIds.mapNotNull { metricId ->
            retests.firstNotNullOfOrNull { retest ->
                val first = of(values[retest.retestOf], metricId)
                val second = of(values[retest.id], metricId)
                FitnessStats.typicalError(
                    second.keys.intersect(first.keys).map { second.getValue(it) - first.getValue(it) },
                )
            }?.let { metricId to it }
        }.toMap()
    }

    private fun of(values: List<AssessmentValue>?, metricId: UUID): Map<UUID, Double> =
        values.orEmpty().filter { it.id.metricId == metricId }.associate { it.id.athleteId to it.value.toDouble() }

    /** The club's results of the escalão and season, in the same test window when the session has one. */
    private fun clubResults(team: Team, window: TestWindow?): Map<UUID, List<Double>> {
        val activity = team.activity
        val teams = teamRepository.findBySeasonAndSportAndLevel(activity.season, activity.sport, activity.level)
        val sessions = assessmentRepository.findByTeamIdIn(teams.map { it.id!! })
            .filter { it.retestOf == null && (window == null || it.window == window) }
        return valueRepository.findByIdAssessmentIdIn(sessions.map { it.id!! })
            .groupBy({ it.id.metricId }, { it.value.toDouble() })
    }

    /** Who the players are and what the club's others did, by test window. */
    private class Club(
        val names: Map<UUID, String>,
        val photos: Map<UUID, String>,
        val peers: Map<TestWindow?, Map<UUID, List<Double>>>,
    )

    private companion object {
        const val DECIMALS = 2
    }
}
