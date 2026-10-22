package pt.adcca.repository

import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.TeamStaffFunction
import pt.adcca.model.TeamStaffFunctionId

interface TeamStaffFunctionRepository : JpaRepository<TeamStaffFunction, TeamStaffFunctionId> {

    fun findByIdTeamId(teamId: UUID): List<TeamStaffFunction>

    fun findByIdTeamIdAndIdCoachId(teamId: UUID, coachId: UUID): List<TeamStaffFunction>

    fun findByIdCoachId(coachId: UUID): List<TeamStaffFunction>

    fun deleteByIdTeamIdAndIdCoachId(teamId: UUID, coachId: UUID)
}
