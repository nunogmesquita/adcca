package pt.adcca.repository

import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.GameEvent
import pt.adcca.model.GameRecordingLock

interface GameEventRepository : JpaRepository<GameEvent, UUID> {

    fun findByEventIdOrderByHalfAscSecondAscSeqAsc(eventId: UUID): List<GameEvent>

    fun findByIdAndEventId(id: UUID, eventId: UUID): GameEvent?

    fun countByEventId(eventId: UUID): Long

    fun findByEventIdIn(eventIds: Collection<UUID>): List<GameEvent>
}

interface GameRecordingLockRepository : JpaRepository<GameRecordingLock, UUID> {

    fun findByEventId(eventId: UUID): GameRecordingLock?

    fun findByEventIdIn(eventIds: Collection<UUID>): List<GameRecordingLock>
}
