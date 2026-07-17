package pt.adcca.repository

import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.TeamAthlete
import pt.adcca.model.TeamAthleteId
import java.util.UUID

interface TeamAthleteRepository : JpaRepository<TeamAthlete, TeamAthleteId> {

    fun findByIdTeamId(teamId: UUID): List<TeamAthlete>

    fun findByIdAthleteId(athleteId: UUID): List<TeamAthlete>

    fun existsByIdTeamIdAndIdAthleteId(teamId: UUID, athleteId: UUID): Boolean
}
