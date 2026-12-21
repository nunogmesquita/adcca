package pt.adcca.repository

import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
import org.springframework.data.repository.query.Param
import pt.adcca.model.SessionAttendance

interface SessionAttendanceRepository : JpaRepository<SessionAttendance, UUID> {

    fun findByEventId(eventId: UUID): List<SessionAttendance>

    fun findByAthleteId(athleteId: UUID): List<SessionAttendance>

    fun findByEventIdIn(eventIds: Collection<UUID>): List<SessionAttendance>

    fun deleteByEventId(eventId: UUID)

    /** The events among [eventIds] whose attendance someone has saved. */
    @Query("select distinct a.eventId from SessionAttendance a where a.eventId in :eventIds")
    fun findTakenEventIds(@Param("eventIds") eventIds: Collection<UUID>): List<UUID>
}
