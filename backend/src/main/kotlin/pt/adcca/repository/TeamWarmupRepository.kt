package pt.adcca.repository

import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.TeamWarmup

interface TeamWarmupRepository : JpaRepository<TeamWarmup, UUID> {

    fun findByTeamIdAndEventIdIsNull(teamId: UUID): TeamWarmup?

    fun findByEventId(eventId: UUID): TeamWarmup?

    fun findByTeamIdInAndEventIdIsNull(teamIds: Collection<UUID>): List<TeamWarmup>
}
