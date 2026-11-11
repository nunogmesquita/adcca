package pt.adcca.service

import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.StaffFunctionRequest
import pt.adcca.controller.dto.StaffFunctionResponse
import pt.adcca.error.BadRequestException
import pt.adcca.error.ConflictException
import pt.adcca.error.Messages
import pt.adcca.model.Coach
import pt.adcca.model.CoachKind
import pt.adcca.model.CoachStaffRole
import pt.adcca.model.CoachStaffRoleId
import pt.adcca.model.enums.StaffFunction
import pt.adcca.repository.CoachStaffRoleRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.TeamRepository
import pt.adcca.repository.TeamStaffFunctionRepository

/**
 * The roles of a STAFF person (a delegado, a physio...). A STAFF person can only be given a team
 * function that is one of their roles; people with a login (COACH) are free per team.
 */
@Service
class CoachStaffRoleService(
    private val roleRepository: CoachStaffRoleRepository,
    private val functionRepository: TeamStaffFunctionRepository,
    private val teamRepository: TeamRepository,
    private val seasonRepository: SeasonRepository,
) {

    @Transactional(readOnly = true)
    fun rolesOf(coachId: UUID): List<StaffFunctionResponse> = toResponses(roleRepository.findByIdCoachId(coachId))

    @Transactional(readOnly = true)
    fun rolesOf(coachIds: Collection<UUID>): Map<UUID, List<StaffFunctionResponse>> =
        roleRepository.findByIdCoachIdIn(coachIds).groupBy { it.id.coachId }.mapValues { toResponses(it.value) }

    /** What each person does on the teams of the active season, once per function; none without one. */
    @Transactional(readOnly = true)
    fun teamFunctionsOf(coachIds: Collection<UUID>): Map<UUID, List<StaffFunctionResponse>> {
        val season = seasonRepository.findByIsActiveTrue().orElse(null)?.name ?: return emptyMap()
        return functionRepository.findByCoachIdInAndSeason(coachIds, season)
            .groupBy { it.id.coachId }
            .mapValues { (_, rows) ->
                rows.sortedBy { it.id.function.ordinal }
                    .map { StaffFunctionResponse(it.id.function, it.label) }
                    .distinct()
            }
    }

    /** At least one role, each one a staff role, no duplicates, and a label for OUTRO. */
    fun validated(requested: List<StaffFunctionRequest>?): List<StaffFunctionRequest> {
        val roles = requested.orEmpty().filter { it.function != null }.distinctBy { it.function }
        if (roles.isEmpty()) throw BadRequestException(Messages.STAFF_ROLE_REQUIRED)
        roles.firstOrNull { it.function !in StaffFunction.STAFF_ROLES }?.let {
            throw BadRequestException(Messages.STAFF_ROLE_INVALID.format(staffFunctionName(it.function!!, null)))
        }
        if (roles.any { it.function == StaffFunction.OUTRO && it.label.isNullOrBlank() }) {
            throw BadRequestException(Messages.STAFF_FUNCTION_LABEL_REQUIRED)
        }
        return roles
    }

    /**
     * Makes [requested] the person's roles. A role that a team still uses as a function cannot go;
     * the error lists those teams.
     */
    @Transactional
    fun replace(coach: Coach, requested: List<StaffFunctionRequest>?) {
        val roles = validated(requested)
        val coachId = coach.id!!
        val wanted = roles.map { it.function!! }.toSet()
        val inUse = functionRepository.findByIdCoachId(coachId).filter { it.id.function !in wanted }
        if (inUse.isNotEmpty()) {
            val teams = teamRepository.findAllById(inUse.map { it.id.teamId }.distinct()).map { it.name }.sorted()
            throw ConflictException(Messages.STAFF_ROLE_IN_USE.format(coach.name, teams.joinToString(", ")))
        }
        roleRepository.deleteByIdCoachId(coachId)
        roleRepository.flush()
        roleRepository.saveAll(
            roles.map {
                CoachStaffRole(
                    CoachStaffRoleId(coachId, it.function!!),
                    label = if (it.function == StaffFunction.OUTRO) it.label?.trim() else null,
                )
            },
        )
    }

    @Transactional
    fun clear(coach: Coach) = roleRepository.deleteByIdCoachId(coach.id!!)

    /** For a STAFF person, every function asked for must be one of their roles. */
    @Transactional(readOnly = true)
    fun requireRoles(person: Coach, functions: List<StaffFunctionRequest>) {
        if (person.kind != CoachKind.STAFF) return
        val roles = roleRepository.findByIdCoachId(person.id!!).map { it.id.role }.toSet()
        functions.firstOrNull { it.function !in roles }?.let {
            throw BadRequestException(
                Messages.STAFF_FUNCTION_NOT_A_ROLE.format(person.name, staffFunctionName(it.function!!, null)),
            )
        }
    }

    private fun toResponses(roles: List<CoachStaffRole>) =
        roles.sortedBy { it.id.role.ordinal }.map { StaffFunctionResponse(it.id.role, it.label) }
}
