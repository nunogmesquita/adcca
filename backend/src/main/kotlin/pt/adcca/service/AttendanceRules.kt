package pt.adcca.service

import java.util.UUID
import pt.adcca.controller.dto.AttendanceCount
import pt.adcca.model.SessionAttendance
import pt.adcca.model.enums.AttendanceStatus
import kotlin.math.roundToLong

/** The arithmetic of attendance and effort. */
object AttendanceRules {
    const val MAX_RPE = 10
    const val MIN_WELLNESS = 1
    const val MAX_WELLNESS = 7
    private const val PERCENT = 100.0

    /** Session load in arbitrary units: effort (0-10) times minutes. Null without an effort score. */
    fun load(rpe: Int?, minutes: Int): Int? = rpe?.let { it * minutes }

    /** Whether the athlete trained, so attendance counts them as present. */
    fun attended(status: AttendanceStatus) = status.trained

    /** How many trained out of everyone on each recorded sheet, by session. */
    fun counts(rows: Collection<SessionAttendance>): Map<UUID, AttendanceCount> =
        rows.groupBy { it.eventId }
            .mapValues { (_, sheet) -> AttendanceCount(sheet.count { attended(it.status) }, sheet.size) }

    /**
     * Attendance per athlete over the sessions that have attendance recorded: those who trained
     * (present or late) out of all recorded sessions in which they appear.
     */
    fun summary(
        rowsBySession: Map<UUID, List<SessionAttendance>>,
        athleteIds: Collection<UUID>,
    ): Map<UUID, Pair<Int, Int>> {
        val sessions = rowsBySession.values.filter { it.isNotEmpty() }
        return athleteIds.associateWith { athleteId ->
            val mine = sessions.mapNotNull { rows -> rows.firstOrNull { it.athleteId == athleteId } }
            mine.size to mine.count { attended(it.status) }
        }
    }

    fun percent(sessions: Int, attended: Int): Int? =
        if (sessions == 0) null else (attended * PERCENT / sessions).roundToLong().toInt()
}
