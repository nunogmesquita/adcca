package pt.adcca.repository

import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.TeamPlaybook

interface TeamPlaybookRepository : JpaRepository<TeamPlaybook, UUID> {

    fun findByTeamId(teamId: UUID): TeamPlaybook?

    fun findByTeamIdIn(teamIds: Collection<UUID>): List<TeamPlaybook>
}
