package pt.adcca.controller.dto

import java.time.Instant
import java.util.UUID
import pt.adcca.model.enums.HomeAway
import pt.adcca.model.enums.TeamEventType

/** One event on the calendar of one of the coach's teams: a training, a game or anything else. */
data class CoachSessionResponse(
    val eventId: UUID,
    val teamId: UUID,
    val teamName: String,
    val sport: String,
    val level: String,
    val type: TeamEventType,
    val title: String?,
    val startsAt: Instant,
    val endsAt: Instant,
    val location: String?,
    /** For trainings: whether anyone has saved the attendance of this session yet. */
    val attendanceTaken: Boolean,
    /** Present for games. */
    val game: CoachSessionGame? = null,
)

/** What the home screen shows of a game: who against, where, and whether the call-up is made. */
data class CoachSessionGame(
    val opponent: String,
    val homeAway: HomeAway,
    val callUpDone: Boolean,
)
