package pt.adcca.service

import java.math.RoundingMode
import java.util.UUID
import org.springframework.stereotype.Component
import pt.adcca.controller.dto.AssessmentCellDto
import pt.adcca.controller.dto.AssessmentValueDto
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.model.Team
import pt.adcca.repository.MetricDefinitionRepository

/** What a testing session may hold: results and N/A marks of the squad, for tests the club has. */
@Component
class AssessmentResultCheck(
    private val metricRepository: MetricDefinitionRepository,
    private val squadService: CoachSquadService,
) {

    /** The results typed, each a number no lower than zero, for a squad athlete and a known test. */
    fun values(team: Team, values: List<AssessmentValueDto>): List<AssessmentValueDto> {
        requireWellFormed(values)
        requireSquad(team, values.map { it.athleteId!! }.toSet())
        requireMetrics(values.map { it.metricId!! }.toSet())
        return values.map { it.copy(value = it.value!!.setScale(SCALE, RoundingMode.HALF_UP)) }
    }

    /** What each athlete does not do; a cell with a result can't also be one of these. */
    fun exemptions(
        team: Team,
        cells: List<AssessmentCellDto>,
        rows: List<AssessmentValueDto>,
    ): Set<Pair<UUID, UUID>> {
        val exempt = cells.map {
            (it.athleteId ?: throw valueInvalid()) to (it.metricId ?: throw valueInvalid())
        }.toSet()
        requireSquad(team, exempt.map { it.first }.toSet())
        requireMetrics(exempt.map { it.second }.toSet())
        if (rows.any { (it.athleteId to it.metricId) in exempt }) throw valueInvalid()
        return exempt
    }

    private fun requireMetrics(ids: Set<UUID>) {
        if (metricRepository.findAllById(ids).size != ids.size) throw valueInvalid()
    }

    private fun valueInvalid() = BadRequestException(Messages.ASSESSMENT_VALUE_INVALID)

    private fun requireWellFormed(values: List<AssessmentValueDto>) {
        if (values.any { malformed(it) }) throw valueInvalid()
        if (values.map { it.athleteId to it.metricId }.toSet().size != values.size) {
            throw BadRequestException(Messages.ASSESSMENT_DUPLICATE)
        }
    }

    private fun malformed(value: AssessmentValueDto): Boolean =
        value.athleteId == null || value.metricId == null || (value.value?.signum() ?: -1) < 0

    private fun requireSquad(team: Team, athleteIds: Set<UUID>) {
        val squad = squadService.activeSquad(team).map { it.athlete.id!! }.toSet()
        if (!squad.containsAll(athleteIds)) throw BadRequestException(Messages.ASSESSMENT_NOT_IN_SQUAD)
    }

    private companion object {
        const val SCALE = 2
    }
}
