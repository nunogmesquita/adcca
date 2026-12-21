package pt.adcca.repository

import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.GameHalfRating

interface GameHalfRatingRepository : JpaRepository<GameHalfRating, UUID> {

    fun findByEventIdIn(eventIds: Collection<UUID>): List<GameHalfRating>

    fun findByEventIdAndHalf(eventId: UUID, half: Int): GameHalfRating?
}
