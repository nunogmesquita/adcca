package pt.adcca.repository

import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.TeamCompetition

interface TeamCompetitionRepository : JpaRepository<TeamCompetition, UUID> {

    fun findByTeamIdAndSeason(teamId: UUID, season: String): TeamCompetition?

    fun findByTeamIdInAndSeason(teamIds: Collection<UUID>, season: String): List<TeamCompetition>

    fun findByTeamId(teamId: UUID): List<TeamCompetition>

    fun deleteByTeamIdAndSeason(teamId: UUID, season: String)
}
