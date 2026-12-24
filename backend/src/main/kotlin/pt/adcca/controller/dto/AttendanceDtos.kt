package pt.adcca.controller.dto

import jakarta.validation.constraints.Size
import java.time.Instant
import java.util.UUID
import pt.adcca.model.enums.AbsenceReason
import pt.adcca.model.enums.AttendanceStatus

data class WellnessDto(val sleep: Int?, val fatigue: Int?, val stress: Int?, val soreness: Int?)

data class AttendanceRowResponse(
    val athleteId: UUID?,
    val name: String,
    val jerseyNumber: Int?,
    /** Birth year, shown for guests so the coach can tell them apart. */
    val birthYear: Int?,
    val guest: Boolean,
    /** A non-member on trial. */
    val trial: Boolean,
    val status: AttendanceStatus,
    /** False until the sheet is saved: the status is then only the suggestion. */
    val saved: Boolean,
    /** Has an open injury, so the suggestion is "Lesionado". */
    val injured: Boolean,
    val note: String?,
    val rpe: Int?,
    /** How long a late athlete trained; null is the whole session. */
    val minutes: Int?,
    /** Session load: effort x minutes; null without an effort score. */
    val loadAu: Int?,
    val wellness: WellnessDto?,
    /** The athlete's photo, a signed link; none for a trial child. */
    val photoUrl: String? = null,
    /** Why they did not come; null when they did, or when no reason was given. */
    val absenceReason: AbsenceReason? = null,
)

data class AttendanceSheetResponse(
    val eventId: UUID,
    val startsAt: Instant,
    val endsAt: Instant,
    /** The training's UT number, counted by date. */
    val utNumber: Int?,
    val durationMinutes: Int,
    val wellnessEnabled: Boolean,
    val recorded: Boolean,
    val rows: List<AttendanceRowResponse>,
)

data class AttendanceRowRequest(
    val athleteId: UUID? = null,
    @field:Size(max = 100)
    val trialName: String? = null,
    val guest: Boolean? = null,
    val status: AttendanceStatus? = null,
    @field:Size(max = 500)
    val note: String? = null,
    val rpe: Int? = null,
    val minutes: Int? = null,
    val wellness: WellnessDto? = null,
    /** Why they did not come. It decides the status: justified, or not when they gave no notice. */
    val absenceReason: AbsenceReason? = null,
)

data class SaveAttendanceRequest(val rows: List<AttendanceRowRequest>? = null)

/** Turns this training's wellness questions on or off. */
data class AttendanceWellnessRequest(val enabled: Boolean)

data class GuestCandidateResponse(val athleteId: UUID, val name: String, val birthYear: Int)

data class AttendanceSummaryResponse(
    val athleteId: UUID,
    /** Sessions with attendance recorded. */
    val sessions: Int,
    val attended: Int,
    /** Whole percent, or null with no recorded sessions. */
    val percent: Int?,
)

/** A training of any team, on the admin's Presenças page. */
data class AdminTrainingResponse(
    val eventId: UUID,
    val teamId: UUID,
    val teamName: String,
    val sport: String,
    val startsAt: Instant,
    val endsAt: Instant,
    val location: String?,
    /** How many came; null while nobody marked it. */
    val attendance: AttendanceCount?,
)
