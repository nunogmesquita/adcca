package pt.adcca.repository

import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.TeamCompetition
import java.util.UUID

interface TeamCompetitionRepository : JpaRepository<TeamCompetition, UUID> {

    fun findByTeamIdAndSeason(teamId: UUID, season: String): TeamCompetition?

    fun findByTeamId(teamId: UUID): List<TeamCompetition>

    fun deleteByTeamIdAndSeason(teamId: UUID, season: String)
}
