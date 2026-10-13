package pt.adcca.repository

import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
import pt.adcca.model.TeamAthlete
import pt.adcca.model.TeamAthleteId

interface TeamAthleteRepository : JpaRepository<TeamAthlete, TeamAthleteId> {

    fun findByIdTeamId(teamId: UUID): List<TeamAthlete>

    fun findByIdAthleteId(athleteId: UUID): List<TeamAthlete>

    fun existsByIdTeamIdAndIdAthleteId(teamId: UUID, athleteId: UUID): Boolean

    @Query("SELECT DISTINCT ta.id.athleteId FROM TeamAthlete ta WHERE ta.id.teamId IN :teamIds")
    fun findAthleteIdsByTeamIdIn(teamIds: Collection<UUID>): List<UUID>
}
