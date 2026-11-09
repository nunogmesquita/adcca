package pt.adcca.service

import java.math.RoundingMode
import java.util.UUID
import org.springframework.dao.OptimisticLockingFailureException
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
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
import pt.adcca.model.AssessmentProtocol
import pt.adcca.model.AssessmentValue
import pt.adcca.model.AssessmentValueId
import pt.adcca.model.Team
import pt.adcca.repository.AssessmentRepository
import pt.adcca.repository.AssessmentValueRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.MetricDefinitionRepository
import pt.adcca.repository.TeamRepository

/**
 * A team's dated testing sessions. Results can only be recorded for squad athletes whose guardian has
 * declared consent, and are only shown for those who still have it. Weight and height results also
 * become measurements of the athlete.
 */
@Service
class AssessmentService(
    private val teamRepository: TeamRepository,
    private val assessmentRepository: AssessmentRepository,
    private val valueRepository: AssessmentValueRepository,
    private val metricRepository: MetricDefinitionRepository,
    private val athleteRepository: AthleteRepository,
    private val squadService: CoachSquadService,
    private val consentService: PhysicalConsentService,
    private val measurementService: AthleteMeasurementService,
) {

    @Transactional(readOnly = true)
    fun list(teamId: UUID, coachId: UUID): List<AssessmentSummaryResponse> {
        accessibleTeam(teamId, coachId)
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
        accessibleTeam(teamId, coachId)
        return toResponse(find(teamId, assessmentId))
    }

    @Transactional
    fun create(teamId: UUID, coachId: UUID, request: SaveAssessmentRequest): AssessmentResponse {
        val team = accessibleTeam(teamId, coachId)
        val assessment = Assessment(teamId, request.assessedOn ?: throw dateRequired(), createdBy = coachId)
        return store(team, assessment, coachId, request)
    }

    @Transactional
    fun update(teamId: UUID, assessmentId: UUID, coachId: UUID, request: SaveAssessmentRequest): AssessmentResponse {
        val team = accessibleTeam(teamId, coachId)
        val assessment = find(teamId, assessmentId)
        if (assessment.version != request.version) throw ConflictException(Messages.ASSESSMENT_STALE)
        assessment.assessedOn = request.assessedOn ?: throw dateRequired()
        return store(team, assessment, coachId, request)
    }

    @Transactional
    fun delete(teamId: UUID, assessmentId: UUID, coachId: UUID) {
        accessibleTeam(teamId, coachId)
        assessmentRepository.delete(find(teamId, assessmentId))
    }

    private fun store(
        team: Team,
        assessment: Assessment,
        coachId: UUID,
        request: SaveAssessmentRequest,
    ): AssessmentResponse {
        val rows = withDecrement(validated(team, request.values.orEmpty()))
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

    private fun validated(team: Team, values: List<AssessmentValueDto>): List<AssessmentValueDto> {
        requireWellFormed(values)
        requireSquadWithConsent(team, values.map { it.athleteId!! }.toSet())
        val known = metricRepository.findAllById(values.map { it.metricId!! }.toSet()).map { it.id }.toSet()
        if (!known.containsAll(values.map { it.metricId })) throw BadRequestException(Messages.ASSESSMENT_VALUE_INVALID)
        return values.map { it.copy(value = it.value!!.setScale(SCALE, RoundingMode.HALF_UP)) }
    }

    private fun requireWellFormed(values: List<AssessmentValueDto>) {
        if (values.any { malformed(it) }) throw BadRequestException(Messages.ASSESSMENT_VALUE_INVALID)
        if (values.map { it.athleteId to it.metricId }.toSet().size != values.size) {
            throw BadRequestException(Messages.ASSESSMENT_DUPLICATE)
        }
    }

    private fun malformed(value: AssessmentValueDto): Boolean =
        value.athleteId == null || value.metricId == null || (value.value?.signum() ?: -1) < 0

    private fun requireSquadWithConsent(team: Team, athleteIds: Set<UUID>) {
        val squad = squadService.activeSquad(team).map { it.athlete.id!! }.toSet()
        if (!squad.containsAll(athleteIds)) throw BadRequestException(Messages.ASSESSMENT_NOT_IN_SQUAD)
        val consent = consentService.grantedFor(athleteIds)
        athleteRepository.findAllById(athleteIds).firstOrNull { consent[it.id] != true }?.let {
            throw BadRequestException(Messages.ASSESSMENT_NO_CONSENT.format(it.name))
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
        val consent = consentService.grantedFor(values.map { it.id.athleteId }.toSet())
        return AssessmentResponse(
            id = assessment.id!!,
            assessedOn = assessment.assessedOn,
            title = assessment.title,
            window = assessment.window,
            retestOf = assessment.retestOf,
            protocol = assessment.protocol?.toDto(),
            version = assessment.version,
            values = values.filter { consent[it.id.athleteId] == true }
                .map { AssessmentValueDto(it.id.athleteId, it.id.metricId, it.value) },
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

    private fun accessibleTeam(teamId: UUID, coachId: UUID): Team {
        val team = teamRepository.findByIdWithDetails(teamId)
            ?: throw NotFoundException(Messages.TEAM_NOT_FOUND.format(teamId))
        CoachTeamAccess.requireFeature(team, coachId, Feature.PHYSICAL)
        return team
    }

    private companion object {
        const val SCALE = 2
    }
}
