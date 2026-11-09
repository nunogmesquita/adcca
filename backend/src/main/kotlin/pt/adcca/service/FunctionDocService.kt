package pt.adcca.service

import java.util.UUID
import org.springframework.dao.OptimisticLockingFailureException
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.FunctionColumnResponse
import pt.adcca.controller.dto.FunctionDocResponse
import pt.adcca.controller.dto.FunctionDocSourceResponse
import pt.adcca.controller.dto.FunctionMomentDto
import pt.adcca.controller.dto.SaveFunctionDocRequest
import pt.adcca.controller.dto.TeamStaffMemberResponse
import pt.adcca.error.ConflictException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.FunctionColumn
import pt.adcca.model.FunctionDoc
import pt.adcca.model.FunctionDocContent
import pt.adcca.model.Team
import pt.adcca.model.enums.FunctionDocKind
import pt.adcca.model.enums.TeamEventType
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.FunctionDocRepository
import pt.adcca.repository.TeamEventRepository
import pt.adcca.repository.TeamRepository

/** The "Funções de jogo" and "Funções de treino" documents of a team. */
@Service
class FunctionDocService(
    private val teamRepository: TeamRepository,
    private val coachRepository: CoachRepository,
    private val functionDocRepository: FunctionDocRepository,
    private val teamStaffService: TeamStaffService,
    private val eventRepository: TeamEventRepository,
) {

    @Transactional(readOnly = true)
    fun get(teamId: UUID, kind: FunctionDocKind, coachId: UUID, eventId: UUID? = null): FunctionDocResponse {
        val team = accessibleTeam(teamId, coachId)
        if (eventId == null) {
            return toResponse(team, kind, functionDocRepository.findByTeamIdAndKindAndEventIdIsNull(teamId, kind))
        }
        checkGame(teamId, eventId)
        val override = functionDocRepository.findByEventIdAndKind(eventId, kind)
        val doc = override ?: functionDocRepository.findByTeamIdAndKindAndEventIdIsNull(teamId, kind)
        return toResponse(team, kind, doc, override = override != null, version = override?.version)
    }

    /** Drops one game's own version, so the game uses the team's document again. */
    @Transactional
    fun deleteOverride(teamId: UUID, kind: FunctionDocKind, coachId: UUID, eventId: UUID) {
        accessibleTeam(teamId, coachId)
        checkGame(teamId, eventId)
        functionDocRepository.findByEventIdAndKind(eventId, kind)?.let { functionDocRepository.delete(it) }
    }

    private fun checkGame(teamId: UUID, eventId: UUID) {
        val event = eventRepository.findById(eventId).orElseThrow { NotFoundException(Messages.EVENT_NOT_FOUND) }
        if (event.teamId != teamId || event.type != TeamEventType.GAME) {
            throw NotFoundException(
                Messages.EVENT_NOT_FOUND,
            )
        }
    }

    @Transactional
    fun save(
        teamId: UUID,
        kind: FunctionDocKind,
        coachId: UUID,
        request: SaveFunctionDocRequest,
        eventId: UUID? = null,
    ): FunctionDocResponse {
        val team = accessibleTeam(teamId, coachId)
        if (eventId != null) checkGame(teamId, eventId)
        val staffIds = teamStaffService.members(team).map { it.coachId }.toSet()
        val content = FunctionDocRules.validated(request, staffIds)
        return store(team, kind, coachId, content, request.version, eventId)
    }

    /** Teams of any season whose document of this kind the coach can copy. */
    @Transactional(readOnly = true)
    fun sources(teamId: UUID, kind: FunctionDocKind, coachId: UUID): List<FunctionDocSourceResponse> {
        accessibleTeam(teamId, coachId)
        val accessible = teamRepository.findAccessibleIdsByCoachId(coachId).filter { it != teamId }
        val withDoc = functionDocRepository.findByKindAndTeamIdInAndEventIdIsNull(
            kind,
            accessible,
        ).map { it.teamId }.toSet()
        return teamRepository.findAllById(withDoc)
            .sortedWith(compareByDescending<Team> { it.activity.season }.thenBy { it.name })
            .map {
                FunctionDocSourceResponse(
                    teamId = it.id!!,
                    teamName = it.name,
                    sport = it.activity.sport,
                    level = it.activity.level,
                    season = it.activity.season,
                )
            }
    }

    /** Replaces this team's document with a copy of another team's. */
    @Transactional
    fun copyFrom(teamId: UUID, kind: FunctionDocKind, coachId: UUID, sourceTeamId: UUID): FunctionDocResponse {
        val team = accessibleTeam(teamId, coachId)
        val source = accessibleTeam(sourceTeamId, coachId)
        val sourceDoc = functionDocRepository.findByTeamIdAndKindAndEventIdIsNull(sourceTeamId, kind)
            ?: throw NotFoundException(Messages.FUNCTION_DOC_NOT_FOUND)

        val sourceStaff = teamStaffService.members(source).associateBy { it.coachId }
        val targetStaffIds = teamStaffService.members(team).map { it.coachId }.toSet()
        val content = FunctionDocRules.copied(sourceDoc.content, targetStaffIds) { column ->
            vacantLabel(column, sourceStaff)
        }
        val existing = functionDocRepository.findByTeamIdAndKindAndEventIdIsNull(teamId, kind)
        return store(team, kind, coachId, content, existing?.version)
    }

    private fun store(
        team: Team,
        kind: FunctionDocKind,
        coachId: UUID,
        content: FunctionDocContent,
        version: Long?,
        eventId: UUID? = null,
    ): FunctionDocResponse {
        val existing = if (eventId == null) {
            functionDocRepository.findByTeamIdAndKindAndEventIdIsNull(team.id!!, kind)
        } else {
            functionDocRepository.findByEventIdAndKind(eventId, kind)
        }
        if (existing != null && existing.version != version) throw stale(existing)
        val doc = existing ?: FunctionDoc(teamId = team.id!!, kind = kind, content = content, eventId = eventId)
        doc.content = content
        doc.updatedBy = coachId
        try {
            return toResponse(team, kind, functionDocRepository.saveAndFlush(doc), override = eventId != null)
        } catch (e: OptimisticLockingFailureException) {
            throw ConflictException(Messages.FUNCTION_DOC_STALE_ANON).apply { initCause(e) }
        }
    }

    private fun stale(doc: FunctionDoc): ConflictException {
        val who = doc.updatedBy?.let { coachRepository.findById(it).orElse(null)?.name }
        return ConflictException(
            if (who != null) Messages.FUNCTION_DOC_STALE.format(who) else Messages.FUNCTION_DOC_STALE_ANON,
        )
    }

    /** "Treinador adjunto" for a person's column; the stored label for a column that was already vacant. */
    private fun vacantLabel(column: FunctionColumn, sourceStaff: Map<UUID, TeamStaffMemberResponse>): String {
        val person = column.coachId?.let { sourceStaff[it] }
        val names = person?.functions.orEmpty().map { staffFunctionName(it.function, it.label) }
        return names.joinToString(" / ").ifEmpty { column.label ?: person?.name.orEmpty() }
            .take(FunctionDocRules.MAX_LABEL)
    }

    private fun toResponse(
        team: Team,
        kind: FunctionDocKind,
        doc: FunctionDoc?,
        override: Boolean = false,
        version: Long? = doc?.version,
    ): FunctionDocResponse {
        val content = doc?.content ?: FunctionDocRules.starter(kind)
        val staff = teamStaffService.members(team)
        val byId = staff.associateBy { it.coachId }
        // Stored columns whose person left the team are hidden; people added since get a column.
        val stored = content.columns.filter { it.coachId == null || it.coachId in byId }
        val shownIds = stored.mapNotNull { it.coachId }.toSet()
        val columns = stored + staff.filter { it.coachId !in shownIds }.map {
            FunctionColumn(id = it.coachId.toString(), coachId = it.coachId)
        }
        return FunctionDocResponse(
            kind = kind,
            version = version,
            override = override,
            moments = content.moments.map { FunctionMomentDto(it.id, it.name) },
            columns = columns.map { column ->
                val person = column.coachId?.let { byId[it] }
                FunctionColumnResponse(
                    id = column.id,
                    coachId = column.coachId,
                    name = person?.name ?: column.label.orEmpty(),
                    functions = person?.functions.orEmpty(),
                    vacant = person == null,
                )
            },
            cells = content.cells,
            notes = content.notes,
            updatedAt = doc?.updatedAt,
            updatedByName = doc?.updatedBy?.let { coachRepository.findById(it).orElse(null)?.name },
        )
    }

    private fun accessibleTeam(teamId: UUID, coachId: UUID): Team {
        val team = teamRepository.findByIdWithDetails(teamId)
            ?: throw NotFoundException(Messages.TEAM_NOT_FOUND.format(teamId))
        CoachTeamAccess.requireFeature(team, coachId, Feature.STAFF)
        return team
    }
}
