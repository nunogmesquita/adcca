package pt.adcca.service

import java.time.Clock
import java.util.UUID
import org.springframework.dao.OptimisticLockingFailureException
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.GamePlanMoveResponse
import pt.adcca.controller.dto.GamePlanResponse
import pt.adcca.controller.dto.SaveGamePlanRequest
import pt.adcca.error.BadRequestException
import pt.adcca.error.ConflictException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.GamePlan
import pt.adcca.model.GamePlanMove
import pt.adcca.model.TeamEvent
import pt.adcca.model.enums.TeamEventType
import pt.adcca.repository.GamePlanRepository
import pt.adcca.repository.TeamEventRepository
import pt.adcca.repository.TeamPlaybookRepository
import pt.adcca.repository.TeamRepository

/**
 * A futsal game's plan: a note on the opponent and moves from the caderno, each with a note. From the
 * game's start time each move keeps a copy of itself, so editing the library never changes a past plan,
 * and the copy is what a tablet saves to open the plan with no network.
 */
@Service
class GamePlanService(
    private val coachTeamAccess: CoachTeamAccess,
    private val teamRepository: TeamRepository,
    private val eventRepository: TeamEventRepository,
    private val repository: GamePlanRepository,
    private val playbookRepository: TeamPlaybookRepository,
    private val moveService: TacticalMoveService,
    private val clock: Clock = Clock.systemUTC(),
) {

    @Transactional
    fun get(teamId: UUID, eventId: UUID, coachId: UUID): GamePlanResponse {
        val event = futsalGame(teamId, eventId, coachId, TeamAccess.READ)
        val plan = repository.findByEventId(eventId)?.also { freezeIfStarted(it, event) }
        return response(teamId, plan)
    }

    @Transactional
    fun save(teamId: UUID, eventId: UUID, coachId: UUID, request: SaveGamePlanRequest): GamePlanResponse {
        val event = futsalGame(teamId, eventId, coachId, TeamAccess.WRITE)
        val existing = repository.findByEventId(eventId)
        if (existing != null && existing.version != request.version) throw ConflictException(Messages.GAME_PLAN_STALE)
        val plan = existing ?: GamePlan(eventId)
        val frozen = existing?.moves.orEmpty().associate { it.moveId to it.frozen }
        plan.opponentNote = text(request.opponentNote, MAX_OPPONENT, "adversário")
        plan.moves = checkedMoves(request).map { it.copy(frozen = frozen[it.moveId]) }
        plan.updatedBy = coachId
        freezeIfStarted(plan, event)
        try {
            repository.saveAndFlush(plan)
        } catch (e: OptimisticLockingFailureException) {
            throw ConflictException(Messages.GAME_PLAN_STALE).apply { initCause(e) }
        }
        return response(teamId, plan)
    }

    /** From kickoff, every move without a copy gets one; a move gone from the library leaves the plan. */
    private fun freezeIfStarted(plan: GamePlan, event: TeamEvent) {
        if (clock.instant().isBefore(event.startsAt)) return
        val missing = plan.moves.filter { it.frozen == null }.mapNotNull { it.moveId }
        if (plan.kickedOff && missing.isEmpty()) return
        val contents = moveService.contents(missing)
        plan.moves = plan.moves.mapNotNull { m ->
            if (m.frozen != null) m else contents[m.moveId]?.let { m.copy(frozen = it) }
        }
        plan.kickedOff = true
        repository.save(plan)
    }

    private fun checkedMoves(request: SaveGamePlanRequest): List<GamePlanMove> {
        val moves = request.moves.orEmpty()
        val ids = moves.map { it.moveId ?: throw BadRequestException(invalid("jogadas")) }
        if (ids.size > MAX_MOVES || ids.toSet().size != ids.size) throw BadRequestException(invalid("jogadas"))
        if (moveService.contents(ids).size != ids.size) throw BadRequestException(invalid("jogadas"))
        return moves.map { GamePlanMove(it.moveId, text(it.note, MAX_NOTE, "nota")) }
    }

    private fun response(teamId: UUID, plan: GamePlan?): GamePlanResponse {
        val moves = plan?.moves.orEmpty()
        val live = moveService.summariesOf(moves.filter { it.frozen == null }.mapNotNull { it.moveId })
            .associateBy { it.id }
        val chapters = playbookRepository.findByTeamId(teamId)?.content?.chapters.orEmpty()
        return GamePlanResponse(
            exists = plan != null,
            version = plan?.version,
            opponentNote = plan?.opponentNote,
            kickedOff = plan?.kickedOff ?: false,
            moves = moves.mapNotNull { m ->
                val id = m.moveId ?: return@mapNotNull null
                val summary = m.frozen?.let { moveService.frozenSummary(id, it, plan!!.updatedAt!!) } ?: live[id]
                summary?.let {
                    GamePlanMoveResponse(it, m.note, chapters.firstOrNull { c -> id in c.moveIds }?.title)
                }
            },
        )
    }

    private fun futsalGame(teamId: UUID, eventId: UUID, coachId: UUID, access: TeamAccess): TeamEvent {
        val team = teamRepository.findByIdWithDetails(teamId)
            ?: throw NotFoundException(Messages.TEAM_NOT_FOUND.format(teamId))
        coachTeamAccess.requireFeature(team, coachId, Feature.PLAYBOOK, access)
        val event = eventRepository.findById(eventId).orElseThrow { NotFoundException(Messages.EVENT_NOT_FOUND) }
        if (event.teamId != teamId || event.type != TeamEventType.GAME) {
            throw NotFoundException(Messages.EVENT_NOT_FOUND)
        }
        return event
    }

    private fun text(value: String?, max: Int, field: String): String? {
        val trimmed = value?.trim()?.ifBlank { null }
        if (trimmed != null && trimmed.length > max) throw BadRequestException(invalid(field))
        return trimmed
    }

    private fun invalid(field: String) = Messages.GAME_PLAN_INVALID.format(field)

    private companion object {
        const val MAX_MOVES = 12
        const val MAX_NOTE = 160
        const val MAX_OPPONENT = 1000
    }
}
