package pt.adcca.service

import java.util.UUID
import org.springframework.dao.OptimisticLockingFailureException
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.ImportSourceResponse
import pt.adcca.controller.dto.SaveWarmupRequest
import pt.adcca.controller.dto.WarmupResponse
import pt.adcca.error.BadRequestException
import pt.adcca.error.ConflictException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Team
import pt.adcca.model.TeamWarmup
import pt.adcca.model.WarmupBlock
import pt.adcca.model.WarmupContent
import pt.adcca.model.enums.TeamEventType
import pt.adcca.repository.TeamEventRepository
import pt.adcca.repository.TeamRepository
import pt.adcca.repository.TeamWarmupRepository

/** A team's warm-up: one for the team, and optionally one game's own version. */
@Service
class WarmupService(
    private val coachTeamAccess: CoachTeamAccess,
    private val teamRepository: TeamRepository,
    private val repository: TeamWarmupRepository,
    private val eventRepository: TeamEventRepository,
    private val importSources: ImportSourceService,
) {

    @Transactional(readOnly = true)
    fun get(teamId: UUID, coachId: UUID, eventId: UUID? = null): WarmupResponse {
        val team = accessibleTeam(teamId, coachId, TeamAccess.READ)
        eventId?.let { checkGame(teamId, it) }
        val own = eventId?.let { repository.findByEventId(it) }
        val warmup = own ?: repository.findByTeamIdAndEventIdIsNull(teamId)
        return WarmupResponse(
            exists = warmup != null,
            override = own != null,
            version = if (eventId == null) warmup?.version else own?.version,
            content = warmup?.content ?: WarmupDefaults.of(AgeRules.of(team)?.ageBand),
        )
    }

    @Transactional
    fun save(teamId: UUID, coachId: UUID, request: SaveWarmupRequest, eventId: UUID? = null): WarmupResponse {
        accessibleTeam(teamId, coachId, TeamAccess.WRITE)
        eventId?.let { checkGame(teamId, it) }
        val content = WarmupContent(checked(request.field), checked(request.goalkeeper))
        val existing = if (eventId == null) {
            repository.findByTeamIdAndEventIdIsNull(teamId)
        } else {
            repository.findByEventId(eventId)
        }
        if (existing != null && existing.version != request.version) {
            throw ConflictException(Messages.WARMUP_STALE)
        }
        val warmup = existing ?: TeamWarmup(teamId, content, eventId)
        warmup.content = content
        warmup.updatedBy = coachId
        try {
            repository.saveAndFlush(warmup)
        } catch (e: OptimisticLockingFailureException) {
            throw ConflictException(Messages.WARMUP_STALE).apply { initCause(e) }
        }
        return WarmupResponse(true, eventId != null, warmup.version, content)
    }

    /** Teams of this sport, any season and any coach, with a warm-up of their own to import. */
    @Transactional(readOnly = true)
    fun sources(teamId: UUID, coachId: UUID): List<ImportSourceResponse> {
        val team = accessibleTeam(teamId, coachId, TeamAccess.WRITE)
        return importSources.list(
            repository.findByTeamIdInAndEventIdIsNull(importSources.candidateIds(team)).map { it.teamId },
        )
    }

    /** Replaces this team's warm-up with a copy of another team's; the games' own versions stay. */
    @Transactional
    fun copy(teamId: UUID, coachId: UUID, sourceTeamId: UUID): WarmupResponse {
        val team = accessibleTeam(teamId, coachId, TeamAccess.WRITE)
        val source = importSources.source(team, sourceTeamId)
        val content = repository.findByTeamIdAndEventIdIsNull(source.id!!)?.content
            ?: throw NotFoundException(Messages.WARMUP_NOT_FOUND)
        val warmup = repository.findByTeamIdAndEventIdIsNull(teamId) ?: TeamWarmup(teamId, content, null)
        warmup.content = content
        warmup.updatedBy = coachId
        repository.saveAndFlush(warmup)
        return WarmupResponse(true, false, warmup.version, content)
    }

    /** Drops one game's own version, so the game follows the team's warm-up again. */
    @Transactional
    fun deleteOverride(teamId: UUID, coachId: UUID, eventId: UUID) {
        accessibleTeam(teamId, coachId, TeamAccess.WRITE)
        checkGame(teamId, eventId)
        repository.findByEventId(eventId)?.let { repository.delete(it) }
    }

    private fun checked(blocks: List<WarmupBlock>?): List<WarmupBlock> {
        val list = blocks.orEmpty().map { it.copy(title = it.title.trim(), text = it.text?.trim()?.ifEmpty { null }) }
        val invalid = list.size > MAX_BLOCKS || list.any {
            it.title.isEmpty() || it.title.length > MAX_TITLE || it.minutes !in 1..MAX_MINUTES ||
                (it.text?.length ?: 0) > MAX_TEXT
        }
        if (invalid) throw BadRequestException(Messages.WARMUP_BLOCK_INVALID)
        return list
    }

    private fun checkGame(teamId: UUID, eventId: UUID) {
        val event = eventRepository.findById(eventId).orElseThrow { NotFoundException(Messages.EVENT_NOT_FOUND) }
        if (event.teamId != teamId || event.type != TeamEventType.GAME) {
            throw NotFoundException(Messages.EVENT_NOT_FOUND)
        }
    }

    private fun accessibleTeam(teamId: UUID, coachId: UUID, access: TeamAccess): Team {
        val team = teamRepository.findByIdWithDetails(teamId)
            ?: throw NotFoundException(Messages.TEAM_NOT_FOUND.format(teamId))
        coachTeamAccess.requireFeature(team, coachId, Feature.WARMUP, access)
        return team
    }

    private companion object {
        const val MAX_BLOCKS = 12
        const val MAX_TITLE = 120
        const val MAX_TEXT = 1000
        const val MAX_MINUTES = 30
    }
}
