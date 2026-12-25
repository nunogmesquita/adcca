package pt.adcca.service

import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.SaveSeasonPlanRequest
import pt.adcca.controller.dto.SeasonPlanResponse
import pt.adcca.controller.dto.TrainingBlockRequest
import pt.adcca.controller.dto.TrainingBlockResponse
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.TeamSeasonPlan
import pt.adcca.model.TrainingBlock
import pt.adcca.repository.TeamRepository
import pt.adcca.repository.TeamSeasonPlanRepository
import pt.adcca.repository.TrainingBlockRepository

/** A team's season plan and its training blocks, for the coaches of that team. */
@Service
class SeasonPlanService(
    private val coachTeamAccess: CoachTeamAccess,
    private val teamRepository: TeamRepository,
    private val planRepository: TeamSeasonPlanRepository,
    private val blockRepository: TrainingBlockRepository,
    private val referencialService: ReferencialService,
) {

    @Transactional(readOnly = true)
    fun plan(teamId: UUID, coachId: UUID): SeasonPlanResponse {
        requireAccess(teamId, coachId, TeamAccess.READ)
        return response(teamId)
    }

    /** The same, for an admin, who has no coach record. */
    @Transactional(readOnly = true)
    fun planAsAdmin(teamId: UUID): SeasonPlanResponse = response(teamId)

    @Transactional
    fun save(teamId: UUID, coachId: UUID, request: SaveSeasonPlanRequest): SeasonPlanResponse {
        requireAccess(teamId, coachId, TeamAccess.WRITE)
        val start = request.competitiveStart
        val end = request.competitiveEnd
        if ((start == null) != (end == null) || (start != null && end!!.isBefore(start))) {
            throw BadRequestException(Messages.PLAN_PERIOD_INVALID)
        }
        val plan = planRepository.findByTeamId(teamId) ?: TeamSeasonPlan(teamId)
        plan.competitiveStart = start
        plan.competitiveEnd = end
        plan.objectives = request.objectives?.trim()?.ifEmpty { null }
        planRepository.save(plan)
        return response(teamId)
    }

    @Transactional
    fun createBlock(teamId: UUID, coachId: UUID, request: TrainingBlockRequest): TrainingBlockResponse {
        requireAccess(teamId, coachId, TeamAccess.WRITE)
        val block = TrainingBlock(teamId, "", request.startsOn ?: invalid(), request.endsOn ?: invalid())
        return apply(block, request)
    }

    @Transactional
    fun updateBlock(
        teamId: UUID,
        coachId: UUID,
        blockId: UUID,
        request: TrainingBlockRequest,
    ): TrainingBlockResponse {
        requireAccess(teamId, coachId, TeamAccess.WRITE)
        return apply(block(teamId, blockId), request)
    }

    @Transactional
    fun deleteBlock(teamId: UUID, coachId: UUID, blockId: UUID) {
        requireAccess(teamId, coachId, TeamAccess.WRITE)
        blockRepository.delete(block(teamId, blockId))
    }

    private fun apply(block: TrainingBlock, request: TrainingBlockRequest): TrainingBlockResponse {
        val name = request.name?.trim().orEmpty()
        val principles = request.principles.orEmpty()
        val objectives = request.objectives.orEmpty()
        val start = request.startsOn ?: invalid()
        val end = request.endsOn ?: invalid()
        if (name.isEmpty()) throw BadRequestException(Messages.BLOCK_NAME_REQUIRED)
        if (end.isBefore(start)) invalid()
        val overlaps = blockRepository.findByTeamIdOrderByStartsOn(block.teamId).any {
            it.id != block.id && !it.startsOn.isAfter(end) && !it.endsOn.isBefore(start)
        }
        if (overlaps) throw BadRequestException(Messages.BLOCK_OVERLAPS)
        val known = referencialService.referencial().principles.map { it.code }.toSet()
        if (!known.containsAll(principles) || principles.size > MAX_PRINCIPLES) {
            throw BadRequestException(Messages.BLOCK_PRINCIPLES_INVALID)
        }
        if (objectives.any { it.length > MAX_OBJECTIVE_LENGTH }) {
            throw BadRequestException(Messages.BLOCK_OBJECTIVE_TOO_LONG)
        }
        block.name = name
        block.startsOn = start
        block.endsOn = end
        block.principles = principles.distinct()
        block.objectives = objectives.map { it.trim() }.filter { it.isNotEmpty() }
        return blockRepository.save(block).toResponse()
    }

    private fun block(teamId: UUID, blockId: UUID): TrainingBlock =
        blockRepository.findById(blockId).filter { it.teamId == teamId }
            .orElseThrow { NotFoundException(Messages.BLOCK_NOT_FOUND) }

    private fun response(teamId: UUID): SeasonPlanResponse {
        val plan = planRepository.findByTeamId(teamId)
        return SeasonPlanResponse(
            competitiveStart = plan?.competitiveStart,
            competitiveEnd = plan?.competitiveEnd,
            objectives = plan?.objectives,
            blocks = blockRepository.findByTeamIdOrderByStartsOn(teamId).map { it.toResponse() },
        )
    }

    private fun requireAccess(teamId: UUID, coachId: UUID, access: TeamAccess) {
        val team = teamRepository.findByIdWithDetails(teamId)
            ?: throw NotFoundException(Messages.TEAM_NOT_FOUND.format(teamId))
        coachTeamAccess.requireFeature(team, coachId, Feature.PLANNING, access)
    }

    private fun invalid(): Nothing = throw BadRequestException(Messages.BLOCK_DATES_INVALID)

    private fun TrainingBlock.toResponse() = TrainingBlockResponse(id!!, name, startsOn, endsOn, principles, objectives)

    private companion object {
        const val MAX_PRINCIPLES = 2
        const val MAX_OBJECTIVE_LENGTH = 200
    }
}
