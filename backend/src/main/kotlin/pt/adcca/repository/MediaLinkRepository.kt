package pt.adcca.repository

import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.MediaLink

interface MediaLinkRepository : JpaRepository<MediaLink, UUID> {
    fun findByEventIdOrderByCreatedAt(eventId: UUID): List<MediaLink>
    fun countByEventId(eventId: UUID): Long
}
