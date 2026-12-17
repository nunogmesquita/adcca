package pt.adcca.service

import java.util.UUID
import org.springframework.dao.OptimisticLockingFailureException
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.ImportSourceResponse
import pt.adcca.controller.dto.PlaybookChapterResponse
import pt.adcca.controller.dto.PlaybookResponse
import pt.adcca.controller.dto.SavePlaybookRequest
import pt.adcca.error.BadRequestException
import pt.adcca.error.ConflictException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.PlaybookChapter
import pt.adcca.model.PlaybookContent
import pt.adcca.model.Team
import pt.adcca.model.TeamPlaybook
import pt.adcca.repository.TacticalMoveRepository
import pt.adcca.repository.TeamPlaybookRepository
import pt.adcca.repository.TeamRepository

/** A futsal team's Caderno Tático: its chapters and the library moves each one shows, read and saved whole. */
@Service
class PlaybookService(
    private val coachTeamAccess: CoachTeamAccess,
    private val teamRepository: TeamRepository,
    private val repository: TeamPlaybookRepository,
    private val moveRepository: TacticalMoveRepository,
    private val moveService: TacticalMoveService,
    private val importSources: ImportSourceService,
) {

    @Transactional(readOnly = true)
    fun get(teamId: UUID, coachId: UUID): PlaybookResponse {
        val team = futsalTeam(teamId, coachId, TeamAccess.READ)
        val playbook = repository.findByTeamId(teamId)
        val content = playbook?.content
            ?: PlaybookContent(PlaybookDefaults.title(team.activity.season), PlaybookDefaults.chapters())
        return response(team, playbook, content)
    }

    @Transactional
    fun save(teamId: UUID, coachId: UUID, request: SavePlaybookRequest): PlaybookResponse {
        val team = futsalTeam(teamId, coachId, TeamAccess.WRITE)
        val content = checked(request)
        val existing = repository.findByTeamId(teamId)
        if (existing != null && existing.version != request.version) throw ConflictException(Messages.PLAYBOOK_STALE)
        val playbook = existing ?: TeamPlaybook(teamId, content)
        playbook.content = content
        playbook.updatedBy = coachId
        try {
            repository.saveAndFlush(playbook)
        } catch (e: OptimisticLockingFailureException) {
            throw ConflictException(Messages.PLAYBOOK_STALE).apply { initCause(e) }
        }
        return response(team, playbook, content)
    }

    /** The cadernos of the other teams of this sport, any season and any coach, newest season first. */
    @Transactional(readOnly = true)
    fun sources(teamId: UUID, coachId: UUID): List<ImportSourceResponse> {
        val team = futsalTeam(teamId, coachId, TeamAccess.WRITE)
        return importSources.list(repository.findByTeamIdIn(importSources.candidateIds(team)).map { it.teamId })
    }

    /**
     * Replaces this team's caderno with a copy of another team's; the moves stay the library's. Moves
     * deleted from the library since are left out, and the answer says how many.
     */
    @Transactional
    fun copy(teamId: UUID, coachId: UUID, sourceTeamId: UUID): PlaybookResponse {
        val team = futsalTeam(teamId, coachId, TeamAccess.WRITE)
        val sourceTeam = importSources.source(team, sourceTeamId)
        val source = repository.findByTeamId(sourceTeam.id!!) ?: throw NotFoundException(Messages.PLAYBOOK_NOT_FOUND)
        val referenced = source.content.chapters.flatMap { it.moveIds }.toSet()
        val existing = moveRepository.findAllById(referenced).mapNotNull { it.id }.toSet()
        val content = source.content.copy(
            title = PlaybookDefaults.title(team.activity.season),
            chapters = source.content.chapters.map { c -> c.copy(moveIds = c.moveIds.filter { it in existing }) },
        )
        val playbook = repository.findByTeamId(teamId) ?: TeamPlaybook(teamId, content)
        playbook.content = content
        playbook.updatedBy = coachId
        repository.saveAndFlush(playbook)
        val dropped = source.content.chapters.sumOf { c -> c.moveIds.count { it !in existing } }
        return response(team, playbook, content).copy(droppedMoves = dropped)
    }

    private fun response(team: Team, playbook: TeamPlaybook?, content: PlaybookContent): PlaybookResponse {
        val moves = moveService.summariesOf(content.chapters.flatMap { it.moveIds }.distinct()).associateBy { it.id }
        return PlaybookResponse(
            exists = playbook != null,
            version = playbook?.version,
            teamName = team.name,
            season = team.activity.season,
            title = content.title,
            chapters = content.chapters.map { c ->
                PlaybookChapterResponse(
                    id = c.id,
                    title = c.title,
                    subtitle = c.subtitle,
                    principles = c.principles,
                    body = c.body,
                    moves = c.moveIds.mapNotNull { moves[it] },
                )
            },
        )
    }

    private fun checked(request: SavePlaybookRequest): PlaybookContent {
        val title = text(request.title, MAX_TITLE, "título") ?: throw BadRequestException(invalid("título"))
        val chapters = request.chapters.orEmpty()
        if (chapters.size > MAX_CHAPTERS) throw BadRequestException(invalid("capítulos"))
        val checked = chapters.map(::chapter)
        if (checked.map { it.id }.toSet().size != checked.size) throw BadRequestException(invalid("capítulos"))
        val moveIds = checked.flatMap { it.moveIds }.toSet()
        if (moveRepository.findAllById(moveIds).size != moveIds.size) throw BadRequestException(invalid("jogadas"))
        return PlaybookContent(title, checked)
    }

    private fun chapter(chapter: PlaybookChapter): PlaybookChapter {
        val principles = chapter.principles.mapNotNull { it.trim().ifEmpty { null } }
        if (principles.size > MAX_PRINCIPLES || principles.any { it.length > MAX_PRINCIPLE }) {
            throw BadRequestException(invalid("princípios"))
        }
        val moveIds = chapter.moveIds.distinct()
        if (moveIds.size > MAX_MOVES) throw BadRequestException(invalid("jogadas"))
        return PlaybookChapter(
            id = chapter.id.trim().ifEmpty { UUID.randomUUID().toString() }.take(MAX_ID),
            title = text(chapter.title, MAX_TITLE, "capítulo") ?: throw BadRequestException(invalid("capítulo")),
            subtitle = text(chapter.subtitle, MAX_SUBTITLE, "subtítulo"),
            principles = principles,
            body = text(chapter.body, MAX_BODY, "texto"),
            moveIds = moveIds,
        )
    }

    private fun text(value: String?, max: Int, field: String): String? {
        val trimmed = value?.trim()?.ifBlank { null }
        if (trimmed != null && trimmed.length > max) throw BadRequestException(invalid(field))
        return trimmed
    }

    private fun invalid(field: String) = Messages.PLAYBOOK_INVALID.format(field)

    private fun futsalTeam(teamId: UUID, coachId: UUID, access: TeamAccess): Team {
        val team = accessibleTeam(teamId, coachId, access)
        if (!TeamFeatures.of(team).playbook) throw BadRequestException(Messages.PLAYBOOK_FUTSAL_ONLY)
        return team
    }

    private fun accessibleTeam(teamId: UUID, coachId: UUID, access: TeamAccess): Team {
        val team = teamRepository.findByIdWithDetails(teamId)
            ?: throw NotFoundException(Messages.TEAM_NOT_FOUND.format(teamId))
        coachTeamAccess.require(team, coachId, access)
        return team
    }

    private companion object {
        const val MAX_TITLE = 120
        const val MAX_SUBTITLE = 160
        const val MAX_CHAPTERS = 16
        const val MAX_PRINCIPLES = 6
        const val MAX_PRINCIPLE = 200
        const val MAX_BODY = 4000
        const val MAX_MOVES = 30
        const val MAX_ID = 40
    }
}
