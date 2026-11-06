package pt.adcca.controller.dto

import java.time.Instant
import java.util.UUID

/** One training session on the calendar of one of the coach's teams. */
data class CoachSessionResponse(
    val eventId: UUID,
    val teamId: UUID,
    val teamName: String,
    val sport: String,
    val level: String,
    val title: String?,
    val startsAt: Instant,
    val endsAt: Instant,
    val location: String?,
    /** Whether anyone has saved the attendance of this session yet. */
    val attendanceTaken: Boolean,
)
