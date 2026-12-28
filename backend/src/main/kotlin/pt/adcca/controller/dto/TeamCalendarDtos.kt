package pt.adcca.controller.dto

import jakarta.validation.constraints.NotEmpty
import jakarta.validation.constraints.Size
import java.time.Instant
import java.time.LocalDate
import java.util.UUID
import pt.adcca.model.enums.PeriodNoteKind
import pt.adcca.model.enums.SeriesScope
import pt.adcca.model.enums.TeamEventType

data class TeamSeasonSettingsResponse(
    val trainingStart: LocalDate,
    val trainingEnd: LocalDate,
    /** What the period would be without any choice: first weekday of September to 31 July. */
    val defaultStart: LocalDate,
    val defaultEnd: LocalDate,
    /** False until the coach has confirmed the period once. */
    val configured: Boolean,
    val generatedAt: Instant?,
)

data class SaveSeasonSettingsRequest(
    val trainingStart: LocalDate? = null,
    val trainingEnd: LocalDate? = null,
)

data class TeamEventResponse(
    val id: UUID,
    val type: TeamEventType,
    val title: String?,
    val startsAt: Instant,
    val endsAt: Instant,
    val location: String?,
    val notes: String?,
    val version: Long,
    /** The UT number, for trainings: counted by date among the team's trainings. */
    val utNumber: Int?,
    /** A game whose time is not known yet; its start is a noon placeholder. */
    val timeTbd: Boolean = false,
    /** Who saved the event last: a coach's name, or "Direção". */
    val updatedByName: String? = null,
    /** Present for games. */
    val game: GameDetailsResponse? = null,
    /** Shared by the events of a weekly series; null for a one-off. */
    val seriesId: UUID? = null,
    /** For trainings: whether its plan has an exercise, so the unit counts as complete. */
    val planSaved: Boolean = false,
    /** For trainings: how many came, once attendance is taken. */
    val attendance: AttendanceCount? = null,
)

data class AttendanceCount(val present: Int, val total: Int)

data class TeamEventRequest(
    val type: TeamEventType? = null,
    @field:Size(max = 120)
    val title: String? = null,
    val startsAt: Instant? = null,
    /** Ignored for games, whose end follows from the sport's fixed length. */
    val endsAt: Instant? = null,
    /** For games: the time is not known yet. */
    val timeTbd: Boolean? = null,
    @field:Size(max = 255)
    val location: String? = null,
    @field:Size(max = 2000)
    val notes: String? = null,
    /** The version being edited; refused when someone saved a newer one. */
    val version: Long? = null,
    /** Required when the type is GAME: the opponent and the rest. */
    val game: GameDetailsRequest? = null,
    /** On create, for anything but a game: repeat the event every week until this day, inclusive. */
    val repeatWeeklyUntil: LocalDate? = null,
    /** On update of an event in a series: only it, or it and the later ones. Only it when left out. */
    val scope: SeriesScope? = null,
)

data class PeriodNoteResponse(val kind: PeriodNoteKind, val key: String, val note: String)

data class SavePeriodNoteRequest(
    val kind: PeriodNoteKind? = null,
    val key: String? = null,
    @field:Size(max = 2000)
    val note: String? = null,
)

data class TeamCalendarResponse(
    val settings: TeamSeasonSettingsResponse,
    val events: List<TeamEventResponse>,
    /** Club-wide and team blackouts that touch the requested range. */
    val blackouts: List<BlackoutResponse>,
    val notes: List<PeriodNoteResponse>,
)

/** The events to delete at once; a season holds a few hundred at most. */
data class DeleteEventsRequest(
    @field:NotEmpty
    @field:Size(max = 500)
    val ids: List<UUID>?,
)
