package pt.adcca.service

import java.time.Duration
import java.time.LocalDate
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.repository.SessionAttendanceRepository
import pt.adcca.repository.TeamEventRepository

/** An athlete's load over the last seven days, and against the seven before (null with nothing to compare). */
data class AthleteLoad(val weekLoad: Int, val weekChangePercent: Int?)

/** One athlete's training load, joined across every team they train with. */
@Service
class AthleteLoadService(
    private val attendanceRepository: SessionAttendanceRepository,
    private val eventRepository: TeamEventRepository,
) {

    @Transactional(readOnly = true)
    fun load(athleteId: UUID, today: LocalDate = LocalDate.now(CalendarRules.LISBON)): AthleteLoad {
        val rows = attendanceRepository.findByAthleteId(athleteId).filter { it.status.trained }
        val events = eventRepository.findAllById(rows.map { it.eventId }).associateBy { it.id }
        val daily = PhysicalLoad.daily(
            rows.mapNotNull { row ->
                val event = events[row.eventId] ?: return@mapNotNull null
                val minutes = row.minutes ?: Duration.between(event.startsAt, event.endsAt).toMinutes().toInt()
                AttendanceRules.load(row.rpe, minutes)
                    ?.let { event.startsAt.atZone(CalendarRules.LISBON).toLocalDate() to it }
            },
        )
        return AthleteLoad(PhysicalLoad.weekLoad(daily, today), PhysicalLoad.weekChangePercent(daily, today))
    }
}
