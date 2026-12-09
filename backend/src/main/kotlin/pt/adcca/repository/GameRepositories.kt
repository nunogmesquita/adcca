package pt.adcca.repository

import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.CallUp
import pt.adcca.model.GameDetails

interface GameDetailsRepository : JpaRepository<GameDetails, UUID> {
    fun findByEventId(eventId: UUID): GameDetails?
    fun findByEventIdIn(eventIds: Collection<UUID>): List<GameDetails>
    fun findByCompetitionIdIn(competitionIds: Collection<UUID>): List<GameDetails>
}

interface CallUpRepository : JpaRepository<CallUp, UUID> {
    fun findByEventId(eventId: UUID): CallUp?
    fun findByEventIdIn(eventIds: Collection<UUID>): List<CallUp>
}
