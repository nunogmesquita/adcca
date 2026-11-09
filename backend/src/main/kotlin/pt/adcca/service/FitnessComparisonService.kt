package pt.adcca.service

import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.FitnessComparisonResponse
import pt.adcca.controller.dto.FitnessMetricComparison
import pt.adcca.controller.dto.FitnessPlayerChange
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Assessment
import pt.adcca.model.AssessmentValue
import pt.adcca.model.MetricDefinition
import pt.adcca.model.Team
import pt.adcca.repository.AssessmentRepository
import pt.adcca.repository.AssessmentValueRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.MetricDefinitionRepository
import pt.adcca.repository.TeamRepository

/**
 * Two of a team's testing sessions side by side: each player against themselves, judged against the
 * test's noise, with where the result sits among the club's players of the same escalão and season.
 * Only athletes whose guardian still consents are read, the club's results included.
 */
@Service
class FitnessComparisonService(
    private val teamRepository: TeamRepository,
    private val assessmentRepository: AssessmentRepository,
    private val valueRepository: AssessmentValueRepository,
    private val metricRepository: MetricDefinitionRepository,
    private val athleteRepository: AthleteRepository,
    private val consentService: PhysicalConsentService,
) {

    @Transactional(readOnly = true)
    fun compare(teamId: UUID, coachId: UUID, fromId: UUID, toId: UUID): FitnessComparisonResponse {
        val team = teamRepository.findByIdWithDetails(teamId)
            ?: throw NotFoundException(Messages.TEAM_NOT_FOUND.format(teamId))
        CoachTeamAccess.requireFeature(team, coachId, Feature.PHYSICAL)
        val from = find(teamId, fromId)
        val to = find(teamId, toId)
        val before = consented(valueRepository.findByIdAssessmentId(fromId)).groupBy { it.id.metricId }
        val after = consented(valueRepository.findByIdAssessmentId(toId)).groupBy { it.id.metricId }
        val metricIds = before.keys + after.keys
        val metrics = metricRepository.findAllById(metricIds).sortedBy { it.name }
        val names = athleteRepository.findAllById(
            (before.values + after.values).flatten().map { it.id.athleteId }.toSet(),
        ).associate { it.id!! to it.name }
        val errors = typicalErrors(teamId, metricIds)
        val peers = clubResults(team, to)
        return FitnessComparisonResponse(
            fromDate = from.assessedOn,
            toDate = to.assessedOn,
            protocolChanged = from.protocol != null && to.protocol != null && from.protocol != to.protocol,
            metrics = metrics.map {
                comparison(it, before[it.id].orEmpty(), after[it.id].orEmpty(), errors[it.id], peers[it.id], names)
            },
        )
    }

    private fun comparison(
        metric: MetricDefinition,
        before: List<AssessmentValue>,
        after: List<AssessmentValue>,
        typicalError: Double?,
        peers: List<Double>?,
        names: Map<UUID, String>,
    ): FitnessMetricComparison {
        val swc = FitnessStats.smallestWorthwhileChange(before.map { it.value.toDouble() })
        val first = before.associate { it.id.athleteId to it.value }
        val second = after.associate { it.id.athleteId to it.value }
        val players = (first.keys + second.keys).map { id ->
            val change = first[id]?.let { start -> second[id]?.minus(start) }
            FitnessPlayerChange(
                athleteId = id,
                name = names[id].orEmpty(),
                before = first[id],
                after = second[id],
                change = change,
                verdict = change?.let { FitnessStats.verdict(it.toDouble(), swc, typicalError, metric.higherIsBetter) },
                percentile = second[id]?.let {
                    FitnessStats.percentile(it.toDouble(), peers.orEmpty(), metric.higherIsBetter)
                },
            )
        }
        return FitnessMetricComparison(
            metricId = metric.id!!,
            name = metric.name,
            unit = metric.unit,
            higherIsBetter = metric.higherIsBetter,
            smallestWorthwhileChange = swc,
            typicalError = typicalError,
            players = players.sortedBy { it.name },
        )
    }

    /** Each test's noise from the team's most recent retest of it. */
    private fun typicalErrors(teamId: UUID, metricIds: Set<UUID>): Map<UUID, Double> {
        val retests = assessmentRepository.findByTeamIdOrderByAssessedOnDesc(teamId).filter { it.retestOf != null }
        val values = consented(
            valueRepository.findByIdAssessmentIdIn(retests.flatMap { listOf(it.id!!, it.retestOf!!) }),
        ).groupBy { it.id.assessmentId }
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
    private fun clubResults(team: Team, to: Assessment): Map<UUID, List<Double>> {
        val activity = team.activity
        val teams = teamRepository.findBySeasonAndSportAndLevel(activity.season, activity.sport, activity.level)
        val sessions = assessmentRepository.findByTeamIdIn(teams.map { it.id!! })
            .filter { it.retestOf == null && (to.window == null || it.window == to.window) }
        return consented(valueRepository.findByIdAssessmentIdIn(sessions.map { it.id!! }))
            .groupBy({ it.id.metricId }, { it.value.toDouble() })
    }

    private fun consented(values: List<AssessmentValue>): List<AssessmentValue> {
        val consent = consentService.grantedFor(values.map { it.id.athleteId }.toSet())
        return values.filter { consent[it.id.athleteId] == true }
    }

    private fun find(teamId: UUID, assessmentId: UUID): Assessment =
        assessmentRepository.findById(assessmentId).filter { it.teamId == teamId }
            .orElseThrow { NotFoundException(Messages.ASSESSMENT_NOT_FOUND) }
}
