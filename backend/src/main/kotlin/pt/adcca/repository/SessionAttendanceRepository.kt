package pt.adcca.repository

import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.SessionAttendance

interface SessionAttendanceRepository : JpaRepository<SessionAttendance, UUID> {

    fun findByEventId(eventId: UUID): List<SessionAttendance>

    fun findByAthleteId(athleteId: UUID): List<SessionAttendance>

    fun findByEventIdIn(eventIds: Collection<UUID>): List<SessionAttendance>

    fun deleteByEventId(eventId: UUID)

    fun existsByEventId(eventId: UUID): Boolean
}
