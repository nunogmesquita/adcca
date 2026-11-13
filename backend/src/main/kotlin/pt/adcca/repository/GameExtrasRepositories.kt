package pt.adcca.repository

import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.GameEffort
import pt.adcca.model.GameEffortId
import pt.adcca.model.MediaLink

interface GameEffortRepository : JpaRepository<GameEffort, GameEffortId> {
    fun findByIdEventId(eventId: UUID): List<GameEffort>
    fun findByIdEventIdIn(eventIds: Collection<UUID>): List<GameEffort>
    fun findByIdAthleteId(athleteId: UUID): List<GameEffort>
    fun deleteByIdEventId(eventId: UUID)
    fun countByIdEventId(eventId: UUID): Long
}

interface MediaLinkRepository : JpaRepository<MediaLink, UUID> {
    fun findByEventIdOrderByCreatedAt(eventId: UUID): List<MediaLink>
    fun countByEventId(eventId: UUID): Long
}
