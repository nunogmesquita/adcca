package pt.adcca.repository

import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.TeamCompetition

interface TeamCompetitionRepository : JpaRepository<TeamCompetition, UUID> {

    /** A team's competitions of [season], in the order they were added. */
    fun findByTeamIdAndSeasonOrderByCreatedAtAsc(teamId: UUID, season: String): List<TeamCompetition>

    fun findByTeamIdInAndSeasonOrderByCreatedAtAsc(teamIds: Collection<UUID>, season: String): List<TeamCompetition>
}
