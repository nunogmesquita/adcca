package pt.adcca.service

import java.time.Instant
import java.util.UUID
import org.springframework.security.core.context.SecurityContextHolder
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.MoveRequest
import pt.adcca.controller.dto.MoveResponse
import pt.adcca.controller.dto.MoveSummaryResponse
import pt.adcca.controller.dto.MoveVersionResponse
import pt.adcca.error.ConflictException
import pt.adcca.error.ForbiddenException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.MoveContent
import pt.adcca.model.TacticalMove
import pt.adcca.model.TacticalMoveVersion
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.TacticalMoveRepository
import pt.adcca.repository.TacticalMoveVersionRepository
import pt.adcca.repository.TeamPlaybookRepository
import pt.adcca.repository.TeamRepository

/**
 * The club's library of tactical moves. Every coach reads it and adds to it; a move is overwritten by its
 * author, an admin, or the staff of a team whose caderno shows it, and everyone else copies it to have their
 * own. Each overwrite is kept as a version.
 */
@Service
@Suppress("TooManyFunctions")
class TacticalMoveService(
    private val moveRepository: TacticalMoveRepository,
    private val versionRepository: TacticalMoveVersionRepository,
    private val coachRepository: CoachRepository,
    private val documentService: DocumentService,
    private val validator: MoveContentValidator,
    private val playbookRepository: TeamPlaybookRepository,
    private val teamRepository: TeamRepository,
) {

    @Transactional(readOnly = true)
    fun list(moment: String?, exerciseId: UUID?, query: String?, authorId: UUID?): List<MoveSummaryResponse> {
        val needle = query?.trim()?.lowercase()?.ifBlank { null }
        val found = moveRepository.findAll().filter { m ->
            (moment == null || m.moment == moment) &&
                (exerciseId == null || exerciseId in m.exerciseIds) &&
                (authorId == null || m.createdBy == authorId) &&
                (needle == null || m.title.lowercase().contains(needle))
        }.sortedByDescending { it.updatedAt }.take(MAX_LISTED)
        return summaries(found)
    }

    /** Moves in the order of [ids], skipping any that no longer exist. */
    @Transactional(readOnly = true)
    fun summariesOf(ids: List<UUID>): List<MoveSummaryResponse> {
        val byId = moveRepository.findAllById(ids.toSet()).associateBy { it.id!! }
        return summaries(ids.mapNotNull { byId[it] })
    }

    /** A move as it was copied into a game plan at kickoff, shown like a library move. */
    fun frozenSummary(moveId: UUID, content: MoveContent, at: Instant): MoveSummaryResponse =
        MoveSummaryResponse(
            id = moveId,
            title = content.title,
            moment = content.moment,
            tactic = content.tactic,
            keyPoints = content.keyPoints,
            frames = content.frames,
            principles = content.principles,
            imageUrl = content.imageDocumentId?.let { documentService.getDownloadUrls(listOf(it))[it] },
            authorName = null,
            authorId = null,
            forkedFromId = null,
            updatedAt = at,
        )

    /** The current content of these moves, for a game plan to copy at kickoff. */
    @Transactional(readOnly = true)
    fun contents(ids: Collection<UUID>): Map<UUID, MoveContent> =
        moveRepository.findAllById(ids.toSet()).associate { it.id!! to it.content() }

    @Transactional(readOnly = true)
    fun get(coachId: UUID, id: UUID): MoveResponse = toResponse(find(id), coachId)

    @Transactional
    fun create(coachId: UUID, request: MoveRequest): MoveResponse {
        val content = validator.validate(request)
        val move = TacticalMove(content.title, content.moment, createdBy = coachId, updatedBy = coachId)
        move.apply(content)
        moveRepository.save(move)
        saveVersion(move, content, coachId)
        return toResponse(move, coachId)
    }

    /** Overwrites the move. An identical save adds no version. */
    @Transactional
    fun update(coachId: UUID, id: UUID, request: MoveRequest): MoveResponse {
        val move = find(id)
        requireEditable(move, coachId)
        val content = validator.validate(request)
        if (content != move.content()) overwrite(move, content, coachId)
        return toResponse(move, coachId)
    }

    /** Brings an old version back as the newest one, so the history keeps both. */
    @Transactional
    fun restore(coachId: UUID, id: UUID, versionNo: Int): MoveResponse {
        val move = find(id)
        requireEditable(move, coachId)
        val old = versionRepository.findByMoveIdAndVersionNo(id, versionNo)
            ?: throw NotFoundException(Messages.MOVE_VERSION_NOT_FOUND)
        if (old.content != move.content()) overwrite(move, old.content, coachId)
        return toResponse(move, coachId)
    }

    /** A new move of this coach's with the same content, remembering where it came from. */
    @Transactional
    fun copy(coachId: UUID, id: UUID): MoveResponse {
        val source = find(id)
        val content = source.content()
        val move = TacticalMove(
            content.title,
            content.moment,
            forkedFromId = source.id,
            createdBy = coachId,
            updatedBy = coachId,
        )
        move.apply(content)
        moveRepository.save(move)
        saveVersion(move, content, coachId)
        return toResponse(move, coachId)
    }

    @Transactional
    fun delete(coachId: UUID, id: UUID) {
        val move = find(id)
        if (move.createdBy != coachId) throw ForbiddenException(Messages.MOVE_ONLY_AUTHOR_DELETES)
        if (teamsShowing(id).isNotEmpty()) throw ConflictException(Messages.MOVE_IN_USE)
        moveRepository.delete(move)
    }

    private fun canEdit(move: TacticalMove, coachId: UUID): Boolean =
        move.createdBy == coachId || isAdmin() ||
            teamsShowing(move.id!!).any { it in teamRepository.findAccessibleIdsByCoachId(coachId) }

    private fun teamsShowing(moveId: UUID): List<UUID> =
        playbookRepository.findAll().filter { p -> p.content.chapters.any { moveId in it.moveIds } }.map { it.teamId }

    private fun requireEditable(move: TacticalMove, coachId: UUID) {
        if (!canEdit(move, coachId)) throw ForbiddenException(Messages.MOVE_NOT_EDITABLE)
    }

    private fun isAdmin(): Boolean =
        SecurityContextHolder.getContext().authentication?.authorities?.any { it.authority == "ROLE_ADMIN" } == true

    private fun overwrite(move: TacticalMove, content: MoveContent, coachId: UUID) {
        move.apply(content)
        move.currentVersion += 1
        move.updatedBy = coachId
        moveRepository.save(move)
        saveVersion(move, content, coachId)
    }

    private fun saveVersion(move: TacticalMove, content: MoveContent, coachId: UUID) {
        versionRepository.save(TacticalMoveVersion(move.id!!, move.currentVersion, content, coachId))
    }

    private fun find(id: UUID): TacticalMove =
        moveRepository.findById(id).orElseThrow { NotFoundException(Messages.MOVE_NOT_FOUND) }

    private fun summaries(moves: List<TacticalMove>): List<MoveSummaryResponse> {
        val names = authorNames(moves.mapNotNull { it.createdBy })
        val urls = documentService.getDownloadUrls(moves.mapNotNull { it.imageDocumentId })
        return moves.map { m ->
            MoveSummaryResponse(
                id = m.id!!,
                title = m.title,
                moment = m.moment,
                tactic = m.tactic,
                keyPoints = m.keyPoints,
                frames = m.frames,
                principles = m.principles,
                imageUrl = m.imageDocumentId?.let { urls[it] },
                authorName = m.createdBy?.let { names[it] },
                authorId = m.createdBy,
                forkedFromId = m.forkedFromId,
                updatedAt = m.updatedAt!!,
            )
        }
    }

    private fun toResponse(move: TacticalMove, coachId: UUID): MoveResponse {
        val versions = versionRepository.findByMoveIdOrderByVersionNoDesc(move.id!!)
        val names = authorNames(
            versions.mapNotNull { it.authorId } + listOfNotNull(move.createdBy, move.updatedBy),
        )
        return MoveResponse(
            id = move.id!!,
            title = move.title,
            moment = move.moment,
            tactic = move.tactic,
            keyPoints = move.keyPoints,
            frames = move.frames,
            principles = move.principles,
            exerciseIds = move.exerciseIds,
            imageDocumentId = move.imageDocumentId,
            speed = move.speed,
            imageUrl = move.imageDocumentId?.let { documentService.getDownloadUrls(listOf(it))[it] },
            forkedFromId = move.forkedFromId,
            currentVersion = move.currentVersion,
            authorName = move.createdBy?.let { names[it] },
            authorId = move.createdBy,
            lastEditorName = move.updatedBy?.let { names[it] },
            updatedAt = move.updatedAt!!,
            canEdit = canEdit(move, coachId),
            versions = versions.map {
                MoveVersionResponse(
                    it.versionNo,
                    it.authorId?.let { id -> names[id] },
                    it.createdAt!!,
                    it.content.title,
                )
            },
        )
    }

    private fun authorNames(ids: Collection<UUID>): Map<UUID, String> =
        coachRepository.findAllById(ids.toSet()).associate { it.id!! to it.name }

    private companion object {
        const val MAX_LISTED = 300
    }
}
