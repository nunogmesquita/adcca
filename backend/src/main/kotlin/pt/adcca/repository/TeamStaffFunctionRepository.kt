package pt.adcca.repository

import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
import pt.adcca.model.TeamStaffFunction
import pt.adcca.model.TeamStaffFunctionId

interface TeamStaffFunctionRepository : JpaRepository<TeamStaffFunction, TeamStaffFunctionId> {

    fun findByIdTeamId(teamId: UUID): List<TeamStaffFunction>

    fun findByIdTeamIdAndIdCoachId(teamId: UUID, coachId: UUID): List<TeamStaffFunction>

    fun findByIdCoachId(coachId: UUID): List<TeamStaffFunction>

    /** What each of [coachIds] does on the teams of [season]. */
    @Query(
        """
        SELECT f FROM TeamStaffFunction f
        WHERE f.id.coachId IN :coachIds
        AND EXISTS (SELECT 1 FROM Team t WHERE t.id = f.id.teamId AND t.activity.season = :season)
        """,
    )
    fun findByCoachIdInAndSeason(coachIds: Collection<UUID>, season: String): List<TeamStaffFunction>

    fun deleteByIdTeamIdAndIdCoachId(teamId: UUID, coachId: UUID)
}
