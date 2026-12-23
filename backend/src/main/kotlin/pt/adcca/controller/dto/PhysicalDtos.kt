package pt.adcca.controller.dto

import jakarta.validation.Valid
import jakarta.validation.constraints.Max
import jakarta.validation.constraints.Min
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Size
import java.math.BigDecimal
import java.time.LocalDate
import java.util.UUID
import pt.adcca.model.enums.BodyPart
import pt.adcca.model.enums.ClearanceRole
import pt.adcca.model.enums.DiagnosedBy
import pt.adcca.model.enums.GateTest
import pt.adcca.model.enums.InjuryAction
import pt.adcca.model.enums.InjuryContext
import pt.adcca.model.enums.InjuryKind
import pt.adcca.model.enums.InjuryMechanism
import pt.adcca.model.enums.InjuryModification
import pt.adcca.model.enums.InjurySeverity
import pt.adcca.model.enums.PlayerPosition
import pt.adcca.model.enums.TestWindow

private const val MAX_FRAME_RATE = 1000L
private const val MAX_METRIC_TEXT = 2000
private const val MAX_MATCH_MINUTE = 80L
private const val MAX_MINUTE_CAP = 120L

data class InjuryRequest(
    val startedOn: LocalDate? = null,
    /** Set when the injury is over; left out while it is open. */
    val endedOn: LocalDate? = null,
    @field:Size(max = 500)
    val description: String? = null,
    val expectedReturn: LocalDate? = null,
    @field:Size(max = 2000)
    val notes: String? = null,
    val bodyPart: BodyPart? = null,
    val kind: InjuryKind? = null,
    val mechanism: InjuryMechanism? = null,
    val action: InjuryAction? = null,
    val occurredIn: InjuryContext? = null,
    @field:Min(0)
    @field:Max(MAX_MATCH_MINUTE)
    val matchMinute: Int? = null,
    val matchSet: Int? = null,
    val diagnosedBy: DiagnosedBy? = null,
    val parentNotified: Boolean? = null,
    val modifications: List<InjuryModification>? = null,
    @field:Min(1)
    @field:Max(MAX_MINUTE_CAP)
    val minuteCap: Int? = null,
)

data class InjuryStageRequest(val stage: Int? = null)

data class InjuryGateRequest(
    val test: GateTest? = null,
    val testedOn: LocalDate? = null,
    val injuredSide: BigDecimal? = null,
    val healthySide: BigDecimal? = null,
)

data class InjuryClearanceRequest(
    @field:Size(max = 120)
    val name: String? = null,
    val role: ClearanceRole? = null,
    val date: LocalDate? = null,
    val documentId: UUID? = null,
)

data class InjuryClearanceUploadRequest(
    @field:NotBlank
    @field:Size(max = 255)
    val fileName: String? = null,
    @field:NotBlank
    val contentType: String? = null,
    val fileSize: Long? = null,
)

data class InjuryStageChangeResponse(val stage: Int, val changedOn: LocalDate, val changedBy: String?)

data class InjuryGateResponse(
    val test: GateTest,
    val testedOn: LocalDate,
    val injuredSide: BigDecimal,
    val healthySide: BigDecimal,
    /** Injured side over healthy side; the spec's gate is 90%. */
    val symmetryPercent: Int?,
)

data class InjuryClearanceResponse(
    val name: String?,
    val role: ClearanceRole?,
    val date: LocalDate?,
    /** A short-lived link to the file. */
    val fileUrl: String?,
)

data class InjuryResponse(
    val id: UUID,
    val startedOn: LocalDate,
    val endedOn: LocalDate?,
    val description: String?,
    val expectedReturn: LocalDate?,
    val notes: String?,
    val open: Boolean,
    val daysLost: Long,
    val severity: InjurySeverity?,
    val bodyPart: BodyPart?,
    val kind: InjuryKind?,
    val mechanism: InjuryMechanism?,
    val action: InjuryAction?,
    val occurredIn: InjuryContext?,
    val matchMinute: Int?,
    val matchSet: Int? = null,
    val diagnosedBy: DiagnosedBy?,
    val parentNotified: Boolean,
    val stage: Int?,
    val modifications: List<InjuryModification>,
    val minuteCap: Int?,
    val gateTests: List<InjuryGateResponse>,
    val clearance: InjuryClearanceResponse?,
    /** A concussion still waiting for the doctor: its gate stays shut. */
    val needsClearance: Boolean,
    val history: List<InjuryStageChangeResponse>,
)

data class AttendanceStatsResponse(val sessions: Int, val attended: Int, val percent: Int?)

data class LoadStatsResponse(
    /** Effort times minutes over the last seven days, in UA. */
    val weekLoad: Int,
    /** Against the seven days before; null with nothing to compare. */
    val weekChangePercent: Int?,
    /** The last eight weeks, oldest first. */
    val weeks: List<WeekLoadResponse>,
)

data class WeekLoadResponse(val weekStart: LocalDate, val load: Int)

/** One training or game that counts towards the athlete's load. */
data class SessionPointResponse(
    val date: LocalDate,
    /** TRAINING or GAME. */
    val kind: String,
    val rpe: Int?,
    val minutes: Int?,
    val load: Int?,
    /** Sleep, fatigue, stress and soreness added up (4-28), when the check-in was done. */
    val hooper: Int?,
)

data class MetricPointResponse(val date: LocalDate, val value: java.math.BigDecimal)

data class MetricSeriesResponse(
    val metricId: UUID,
    val name: String,
    val unit: String?,
    val higherIsBetter: Boolean,
    val points: List<MetricPointResponse>,
)

/** The physical report of one athlete. */
data class PhysicalReportResponse(
    val athleteId: UUID,
    val name: String,
    /** Whether every season is shown, or only those of the coach's own teams. */
    val allSeasons: Boolean,
    /** Whether the coach may add to the athlete's health record (injuries, EMD, measures). */
    val canEdit: Boolean = false,
    val attendance: AttendanceStatsResponse?,
    val load: LoadStatsResponse?,
    val sessions: List<SessionPointResponse>,
    val metrics: List<MetricSeriesResponse>,
    val injuries: List<InjuryResponse>,
    /** The sports of the athlete's teams in their latest season, for the injury terms to offer. */
    val sports: List<String> = emptyList(),
)

data class MetricResponse(
    val id: UUID,
    val code: String,
    val name: String,
    val unit: String?,
    val higherIsBetter: Boolean,
    val builtin: Boolean,
    val purpose: String?,
    /** One step per line. */
    val steps: String?,
    val material: String?,
    val expected: String?,
    /** Whether the coach asking may change it. */
    val editable: Boolean,
)

data class MetricRequest(
    @field:Size(max = 80)
    val name: String? = null,
    @field:Size(max = 20)
    val unit: String? = null,
    val higherIsBetter: Boolean? = null,
    @field:Size(max = MAX_METRIC_TEXT)
    val purpose: String? = null,
    @field:Size(max = MAX_METRIC_TEXT)
    val steps: String? = null,
    @field:Size(max = MAX_METRIC_TEXT)
    val material: String? = null,
    @field:Size(max = MAX_METRIC_TEXT)
    val expected: String? = null,
)

data class AssessmentValueDto(
    val athleteId: UUID? = null,
    val metricId: UUID? = null,
    val value: java.math.BigDecimal? = null,
)

/** A test an athlete does not do in this session. */
data class AssessmentCellDto(
    val athleteId: UUID? = null,
    val metricId: UUID? = null,
)

data class AssessmentProtocolDto(
    @field:Size(max = 60)
    val testVersion: String? = null,
    @field:Size(max = 60)
    val startType: String? = null,
    @field:Size(max = 60)
    val device: String? = null,
    @field:Min(1)
    @field:Max(MAX_FRAME_RATE)
    val frameRate: Int? = null,
    @field:Size(max = 60)
    val surface: String? = null,
    @field:Size(max = 60)
    val footwear: String? = null,
    @field:Size(max = 60)
    val timeOfDay: String? = null,
)

data class SaveAssessmentRequest(
    val assessedOn: LocalDate? = null,
    @field:Size(max = 120)
    val title: String? = null,
    val window: TestWindow? = null,
    /** The earlier session this one repeats. */
    val retestOf: UUID? = null,
    @field:Valid
    val protocol: AssessmentProtocolDto? = null,
    /** The version that was loaded; null for a new assessment. */
    val version: Long? = null,
    val values: List<AssessmentValueDto>? = null,
    val notApplicable: List<AssessmentCellDto>? = null,
)

data class AssessmentSummaryResponse(
    val id: UUID,
    val assessedOn: LocalDate,
    val title: String?,
    val window: TestWindow?,
    val retestOf: UUID?,
    val athletes: Int,
    val values: Int,
)

data class AssessmentResponse(
    val id: UUID,
    val assessedOn: LocalDate,
    val title: String?,
    val window: TestWindow?,
    val retestOf: UUID?,
    val protocol: AssessmentProtocolDto?,
    val version: Long,
    val values: List<AssessmentValueDto>,
    val notApplicable: List<AssessmentCellDto>,
)

data class OpenInjuryResponse(
    val id: UUID,
    val startedOn: LocalDate,
    val description: String?,
    val expectedReturn: LocalDate?,
    val stage: Int?,
)

/** One squad athlete as the physical tab shows them. */
data class PhysicalAthleteResponse(
    val athleteId: UUID,
    val name: String,
    val jerseyNumber: Int?,
    val birthDate: LocalDate,
    val injury: OpenInjuryResponse?,
    /** Null below the age these numbers are shown. */
    val weekLoad: Int?,
    val weekChangePercent: Int?,
    /** The athlete's photo, a signed link; null without one. */
    val photoUrl: String? = null,
    val position: PlayerPosition? = null,
)

/** One thing the coach should look at, with where to go to do it. */
data class CoachTodoResponse(
    /**
     * ATTENDANCE_MISSING, INJURY_OPEN, PLAN_MISSING, EMD_DUE, MODELO2_DUE, PROFILE_INCOMPLETE,
     * CALLUP_MISSING, GAME_STILL_LIVE or INJURY_TO_RECORD (detail: the opponent).
     */
    val type: String,
    val teamId: UUID? = null,
    val teamName: String? = null,
    val eventId: UUID? = null,
    val athleteId: UUID? = null,
    val athleteName: String? = null,
    val date: LocalDate? = null,
    /** Which licence. */
    val detail: String? = null,
)
