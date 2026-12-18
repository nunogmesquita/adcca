package pt.adcca.service

import java.util.UUID
import org.springframework.data.domain.PageRequest
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.AddStaffMemberRequest
import pt.adcca.controller.dto.CreateStaffPersonRequest
import pt.adcca.controller.dto.StaffCandidateResponse
import pt.adcca.controller.dto.StaffFunctionRequest
import pt.adcca.controller.dto.StaffFunctionResponse
import pt.adcca.controller.dto.TeamStaffMemberResponse
import pt.adcca.error.BadRequestException
import pt.adcca.error.ConflictException
import pt.adcca.error.Messages
import pt.adcca.error.ForbiddenException
import pt.adcca.error.NotFoundException
import pt.adcca.model.Coach
import pt.adcca.model.CoachKind
import pt.adcca.model.Team
import pt.adcca.model.TeamStaffFunction
import pt.adcca.model.TeamStaffFunctionId
import pt.adcca.model.enums.EntityType
import pt.adcca.model.enums.StaffFunction
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.TeamRepository
import pt.adcca.repository.TeamStaffFunctionRepository

/** A team's technical staff, managed by any coach on the team (or its activity's head coach). */
@Service
class TeamStaffService(
    private val coachTeamAccess: CoachTeamAccess,
    private val teamRepository: TeamRepository,
    private val coachRepository: CoachRepository,
    private val functionRepository: TeamStaffFunctionRepository,
    private val documentService: DocumentService,
    private val staffRoleService: CoachStaffRoleService,
) {

    @Transactional(readOnly = true)
    fun list(teamId: UUID, coachId: UUID): List<TeamStaffMemberResponse> =
        toResponses(accessibleTeam(teamId, coachId, TeamAccess.READ))

    @Transactional(readOnly = true)
    fun candidates(
        teamId: UUID,
        coachId: UUID,
        query: String?,
        isAdmin: Boolean = false,
    ): List<StaffCandidateResponse> {
        val team = accessibleTeam(teamId, coachId, TeamAccess.WRITE)
        val onTeam = team.coaches.mapNotNull { it.id }.toSet()
        val q = query?.trim().orEmpty().lowercase()
        val matches = coachRepository.findAll(PageRequest.of(0, MAX_CANDIDATES_SCAN)).content
            .filter { it.active && it.id !in onTeam && (q.isEmpty() || it.name.lowercase().contains(q)) }
            .filter { isAdmin || it.kind == CoachKind.STAFF }
            .sortedBy { it.name.lowercase() }
            .take(MAX_CANDIDATES)
        val roles = staffRoleService.rolesOf(matches.mapNotNull { it.id })
        return matches.map { StaffCandidateResponse(it.id!!, it.name, it.kind, roles[it.id].orEmpty()) }
    }

    @Transactional
    fun add(
        teamId: UUID,
        coachId: UUID,
        request: AddStaffMemberRequest,
        isAdmin: Boolean = false,
    ): List<TeamStaffMemberResponse> {
        val team = accessibleTeam(teamId, coachId, TeamAccess.WRITE)
        val personId = request.coachId ?: throw BadRequestException(Messages.COACH_NOT_FOUND.format("null"))
        val person = coachRepository.findById(personId)
            .orElseThrow { NotFoundException(Messages.COACH_NOT_FOUND.format(personId)) }
        requireMayManage(person, isAdmin)
        if (team.coaches.any { it.id == personId }) throw ConflictException(Messages.STAFF_ALREADY_ON_TEAM)
        val functions = validated(request.functions)
        staffRoleService.requireRoles(person, functions)
        return join(team, person, functions)
    }

    @Transactional
    fun createPerson(teamId: UUID, coachId: UUID, request: CreateStaffPersonRequest): List<TeamStaffMemberResponse> {
        val team = accessibleTeam(teamId, coachId, TeamAccess.WRITE)
        // What the new person is asked to do here is also what they are: their roles.
        val functions = staffRoleService.validated(request.functions)
        val person = coachRepository.save(
            Coach(
                name = "",
                fullName = request.fullName.orEmpty(),
                phone = request.phone?.ifBlank { null },
                kind = CoachKind.STAFF,
            ),
        )
        staffRoleService.replace(person, functions)
        return join(team, person, functions)
    }

    @Transactional
    fun setFunctions(
        teamId: UUID,
        coachId: UUID,
        personId: UUID,
        requested: List<StaffFunctionRequest>?,
    ): List<TeamStaffMemberResponse> {
        val team = accessibleTeam(teamId, coachId, TeamAccess.WRITE)
        if (team.coaches.none { it.id == personId }) throw NotFoundException(Messages.STAFF_MEMBER_NOT_ON_TEAM)
        val functions = validated(requested)
        val person = team.coaches.first { it.id == personId }
        staffRoleService.requireRoles(person, functions)
        writeFunctions(teamId, personId, functions)
        return toResponses(team)
    }

    @Transactional
    fun remove(teamId: UUID, coachId: UUID, personId: UUID, isAdmin: Boolean = false): List<TeamStaffMemberResponse> {
        val team = accessibleTeam(teamId, coachId, TeamAccess.WRITE)
        if (personId == coachId) throw BadRequestException(Messages.STAFF_CANNOT_REMOVE_SELF)
        team.coaches.firstOrNull { it.id == personId }?.let { requireMayManage(it, isAdmin) }
        if (!team.coaches.removeIf { it.id == personId }) {
            throw NotFoundException(Messages.STAFF_MEMBER_NOT_ON_TEAM)
        }
        teamRepository.saveAndFlush(team)
        return toResponses(team)
    }

    /**
     * A coach account can log in and see the team's athletes, so only the direção gives or takes
     * that access. Coaches manage the staff people who never log in.
     */
    private fun requireMayManage(person: Coach, isAdmin: Boolean) {
        if (!isAdmin && person.kind == CoachKind.COACH) throw ForbiddenException(Messages.STAFF_COACHES_ADMIN_ONLY)
    }

    private fun accessibleTeam(teamId: UUID, coachId: UUID, access: TeamAccess): Team {
        val team = teamRepository.findByIdWithDetails(teamId)
            ?: throw NotFoundException(Messages.TEAM_NOT_FOUND.format(teamId))
        coachTeamAccess.require(team, coachId, access)
        return team
    }

    private fun join(team: Team, person: Coach, functions: List<StaffFunctionRequest>): List<TeamStaffMemberResponse> {
        team.coaches.add(person)
        teamRepository.saveAndFlush(team)
        writeFunctions(team.id!!, person.id!!, functions)
        return toResponses(team)
    }

    private fun writeFunctions(teamId: UUID, personId: UUID, functions: List<StaffFunctionRequest>) {
        functionRepository.deleteByIdTeamIdAndIdCoachId(teamId, personId)
        functionRepository.flush()
        functionRepository.saveAll(
            functions.map {
                TeamStaffFunction(
                    id = TeamStaffFunctionId(teamId, personId, it.function!!),
                    label = if (it.function == StaffFunction.OUTRO) it.label?.trim() else null,
                )
            },
        )
    }

    /** At least one function, no duplicates, and a label for OUTRO. */
    private fun validated(requested: List<StaffFunctionRequest>?): List<StaffFunctionRequest> {
        val functions = requested.orEmpty().filter { it.function != null }.distinctBy { it.function }
        if (functions.isEmpty()) throw BadRequestException(Messages.STAFF_FUNCTION_REQUIRED)
        if (functions.any { it.function == StaffFunction.OUTRO && it.label.isNullOrBlank() }) {
            throw BadRequestException(Messages.STAFF_FUNCTION_LABEL_REQUIRED)
        }
        return functions
    }

    /** The team's staff with their functions, sorted by name. */
    @Transactional(readOnly = true)
    fun members(team: Team): List<TeamStaffMemberResponse> = toResponses(team)

    private fun toResponses(team: Team): List<TeamStaffMemberResponse> {
        val byPerson = functionRepository.findByIdTeamId(team.id!!).groupBy { it.id.coachId }
        val photos = documentService.getPhotoUrls(EntityType.COACH, team.coaches.map { it.id!! })
        val roles = staffRoleService.rolesOf(team.coaches.map { it.id!! })
        return team.coaches
            .sortedBy { it.name.lowercase() }
            .map { person ->
                TeamStaffMemberResponse(
                    coachId = person.id!!,
                    name = person.name,
                    kind = person.kind,
                    phone = person.phone,
                    photoUrl = photos[person.id],
                    functions = byPerson[person.id].orEmpty()
                        .sortedBy { it.id.function.ordinal }
                        .map { StaffFunctionResponse(it.id.function, it.label) },
                    roles = roles[person.id].orEmpty(),
                )
            }
    }

    private companion object {
        const val MAX_CANDIDATES = 20
        const val MAX_CANDIDATES_SCAN = 1000
    }
}

/** The name shown for a function: the label for OUTRO, the Portuguese name otherwise. */
fun staffFunctionName(function: StaffFunction, label: String?): String =
    if (function == StaffFunction.OUTRO && !label.isNullOrBlank()) {
        label
    } else {
        when (function) {
            StaffFunction.TREINADOR_PRINCIPAL -> "Treinador principal"
            StaffFunction.TREINADOR_ADJUNTO -> "Treinador adjunto"
            StaffFunction.TREINADOR_GR -> "Treinador de guarda-redes"
            StaffFunction.PREPARADOR_FISICO -> "Preparador físico"
            StaffFunction.DELEGADO -> "Delegado"
            StaffFunction.FISIOTERAPEUTA -> "Fisioterapeuta"
            StaffFunction.ENFERMEIRO -> "Enfermeiro"
            StaffFunction.TEAM_MANAGER -> "Team manager"
            StaffFunction.ANALISTA -> "Analista"
            StaffFunction.OUTRO -> "Outro"
        }
    }
