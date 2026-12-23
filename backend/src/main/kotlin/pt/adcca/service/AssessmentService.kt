package pt.adcca.service

import java.math.RoundingMode
import java.util.UUID
import org.springframework.dao.OptimisticLockingFailureException
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.AssessmentCellDto
import pt.adcca.controller.dto.AssessmentProtocolDto
import pt.adcca.controller.dto.AssessmentResponse
import pt.adcca.controller.dto.AssessmentSummaryResponse
import pt.adcca.controller.dto.AssessmentValueDto
import pt.adcca.controller.dto.SaveAssessmentRequest
import pt.adcca.error.BadRequestException
import pt.adcca.error.ConflictException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Assessment
import pt.adcca.model.AssessmentExemption
import pt.adcca.model.AssessmentProtocol
import pt.adcca.model.AssessmentValue
import pt.adcca.model.AssessmentValueId
import pt.adcca.model.Team
import pt.adcca.repository.AssessmentExemptionRepository
import pt.adcca.repository.AssessmentRepository
import pt.adcca.repository.AssessmentValueRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.MetricDefinitionRepository
import pt.adcca.repository.TeamRepository

/**
 * A team's dated testing sessions. Results can only be recorded for squad athletes. Weight and height
 * results also become measurements of the athlete.
 */
@Service
class AssessmentService(
    private val coachTeamAccess: CoachTeamAccess,
    private val teamRepository: TeamRepository,
    private val assessmentRepository: AssessmentRepository,
    private val valueRepository: AssessmentValueRepository,
    private val exemptionRepository: AssessmentExemptionRepository,
    private val metricRepository: MetricDefinitionRepository,
    private val athleteRepository: AthleteRepository,
    private val results: AssessmentResultCheck,
    private val measurementService: AthleteMeasurementService,
) {

    @Transactional(readOnly = true)
    fun list(teamId: UUID, coachId: UUID): List<AssessmentSummaryResponse> {
        accessibleTeam(teamId, coachId, TeamAccess.READ)
        val assessments = assessmentRepository.findByTeamIdOrderByAssessedOnDesc(teamId)
        val values = valueRepository.findByIdAssessmentIdIn(assessments.map { it.id!! }).groupBy { it.id.assessmentId }
        return assessments.map { a ->
            val own = values[a.id].orEmpty()
            AssessmentSummaryResponse(
                a.id!!,
                a.assessedOn,
                a.title,
                a.window,
                a.retestOf,
                own.map { it.id.athleteId }.toSet().size,
                own.size,
            )
        }
    }

    @Transactional(readOnly = true)
    fun get(teamId: UUID, assessmentId: UUID, coachId: UUID): AssessmentResponse {
        accessibleTeam(teamId, coachId, TeamAccess.READ)
        return toResponse(find(teamId, assessmentId))
    }

    @Transactional
    fun create(teamId: UUID, coachId: UUID, request: SaveAssessmentRequest): AssessmentResponse {
        val team = accessibleTeam(teamId, coachId, TeamAccess.WRITE)
        val assessment = Assessment(teamId, request.assessedOn ?: throw dateRequired(), createdBy = coachId)
        return store(team, assessment, coachId, request)
    }

    @Transactional
    fun update(teamId: UUID, assessmentId: UUID, coachId: UUID, request: SaveAssessmentRequest): AssessmentResponse {
        val team = accessibleTeam(teamId, coachId, TeamAccess.WRITE)
        val assessment = find(teamId, assessmentId)
        if (assessment.version != request.version) throw ConflictException(Messages.ASSESSMENT_STALE)
        assessment.assessedOn = request.assessedOn ?: throw dateRequired()
        return store(team, assessment, coachId, request)
    }

    @Transactional
    fun delete(teamId: UUID, assessmentId: UUID, coachId: UUID) {
        accessibleTeam(teamId, coachId, TeamAccess.WRITE)
        assessmentRepository.delete(find(teamId, assessmentId))
    }

    private fun store(
        team: Team,
        assessment: Assessment,
        coachId: UUID,
        request: SaveAssessmentRequest,
    ): AssessmentResponse {
        val rows = withDecrement(results.values(team, request.values.orEmpty()))
        val exempt = results.exemptions(team, request.notApplicable.orEmpty(), rows)
        assessment.title = request.title?.trim()?.ifBlank { null }
        assessment.window = request.window
        assessment.retestOf = validRetest(team, assessment, request)
        assessment.protocol = request.protocol?.toModel()
        assessment.updatedBy = coachId
        try {
            val saved = assessmentRepository.saveAndFlush(assessment)
            valueRepository.deleteByIdAssessmentId(saved.id!!)
            valueRepository.flush()
            valueRepository.saveAll(
                rows.map { AssessmentValue(AssessmentValueId(saved.id!!, it.athleteId!!, it.metricId!!), it.value!!) },
            )
            exemptionRepository.deleteByIdAssessmentId(saved.id!!)
            exemptionRepository.flush()
            exemptionRepository.saveAll(
                exempt.map { (athleteId, metricId) ->
                    AssessmentExemption(AssessmentValueId(saved.id!!, athleteId, metricId))
                },
            )
            recordMeasurements(saved, rows, coachId)
            return toResponse(saved)
        } catch (e: OptimisticLockingFailureException) {
            throw ConflictException(Messages.ASSESSMENT_STALE).apply { initCause(e) }
        }
    }

    /** A retest repeats an earlier session of the same team. */
    private fun validRetest(team: Team, assessment: Assessment, request: SaveAssessmentRequest): UUID? {
        val originalId = request.retestOf ?: return null
        val original = assessmentRepository.findById(originalId).filter { it.teamId == team.id }
            .orElseThrow { BadRequestException(Messages.ASSESSMENT_RETEST_INVALID) }
        if (original.id == assessment.id || original.assessedOn > assessment.assessedOn) {
            throw BadRequestException(Messages.ASSESSMENT_RETEST_INVALID)
        }
        return originalId
    }

    /** The decrement is worked out from the RSA's best and mean, never typed. */
    private fun withDecrement(rows: List<AssessmentValueDto>): List<AssessmentValueDto> {
        val metrics = metricRepository.findByCodeIn(
            listOf(FitnessBattery.RSA_BEST, FitnessBattery.RSA_MEAN, FitnessBattery.RSA_DECREMENT),
        ).associateBy { it.code }
        val decrementId = metrics[FitnessBattery.RSA_DECREMENT]?.id ?: return rows
        val typed = rows.filter { it.metricId != decrementId }
        val best = typed.filter { it.metricId == metrics[FitnessBattery.RSA_BEST]?.id }
            .associate { it.athleteId to it.value!! }
        val mean = typed.filter { it.metricId == metrics[FitnessBattery.RSA_MEAN]?.id }
            .associate { it.athleteId to it.value!! }
        return typed + best.mapNotNull { (athleteId, fastest) ->
            FitnessStats.decrementPercent(fastest, mean[athleteId])
                ?.let { AssessmentValueDto(athleteId, decrementId, it) }
        }
    }

    /** Weight and height results are also readings of the athlete, dated like the session. */
    private fun recordMeasurements(assessment: Assessment, rows: List<AssessmentValueDto>, coachId: UUID) {
        val metrics = metricRepository.findAllById(rows.map { it.metricId!! }.toSet()).associateBy { it.id }
        val athletes = athleteRepository.findAllById(rows.map { it.athleteId!! }.toSet()).associateBy { it.id }
        rows.forEach { row ->
            val kind = metrics[row.metricId]?.measurementKind
            val athlete = athletes[row.athleteId]
            if (kind != null && athlete != null) {
                val reading = row.value!!.setScale(1, RoundingMode.HALF_UP)
                measurementService.upsertForDay(athlete, kind, reading, assessment.assessedOn, coachId)
            }
        }
    }

    private fun toResponse(assessment: Assessment): AssessmentResponse {
        val values = valueRepository.findByIdAssessmentId(assessment.id!!)
        return AssessmentResponse(
            id = assessment.id!!,
            assessedOn = assessment.assessedOn,
            title = assessment.title,
            window = assessment.window,
            retestOf = assessment.retestOf,
            protocol = assessment.protocol?.toDto(),
            version = assessment.version,
            values = values
                .map { AssessmentValueDto(it.id.athleteId, it.id.metricId, it.value) },
            notApplicable = exemptionRepository.findByIdAssessmentId(assessment.id!!)
                .map { AssessmentCellDto(it.id.athleteId, it.id.metricId) },
        )
    }

    private fun AssessmentProtocolDto.toModel() =
        AssessmentProtocol(testVersion, startType, device, frameRate, surface, footwear, timeOfDay)

    private fun AssessmentProtocol.toDto() =
        AssessmentProtocolDto(testVersion, startType, device, frameRate, surface, footwear, timeOfDay)

    private fun find(teamId: UUID, assessmentId: UUID): Assessment =
        assessmentRepository.findById(assessmentId).filter { it.teamId == teamId }
            .orElseThrow { NotFoundException(Messages.ASSESSMENT_NOT_FOUND) }

    private fun dateRequired() = BadRequestException(Messages.ASSESSMENT_DATE_REQUIRED)

    private fun accessibleTeam(teamId: UUID, coachId: UUID, access: TeamAccess): Team {
        val team = teamRepository.findByIdWithDetails(teamId)
            ?: throw NotFoundException(Messages.TEAM_NOT_FOUND.format(teamId))
        coachTeamAccess.requireFeature(team, coachId, Feature.PHYSICAL, access)
        return team
    }
}
