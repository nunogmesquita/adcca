package pt.adcca.controller.dto

import jakarta.validation.Valid
import jakarta.validation.constraints.Max
import jakarta.validation.constraints.Min
import jakarta.validation.constraints.Size
import java.time.LocalDate
import java.util.UUID
import pt.adcca.model.enums.TestWindow

private const val MAX_FRAME_RATE = 1000L

data class InjuryRequest(
    val startedOn: LocalDate? = null,
    /** Set when the injury is over; left out while it is open. */
    val endedOn: LocalDate? = null,
    @field:Size(max = 500)
    val description: String? = null,
    val expectedReturn: LocalDate? = null,
    @field:Size(max = 2000)
    val notes: String? = null,
)

data class InjuryResponse(
    val id: UUID,
    val startedOn: LocalDate,
    val endedOn: LocalDate?,
    val description: String?,
    val expectedReturn: LocalDate?,
    val notes: String?,
    val open: Boolean,
)

data class AttendanceStatsResponse(val sessions: Int, val attended: Int, val percent: Int?)

data class LoadStatsResponse(
    /** Effort times minutes over the last seven days, in UA. */
    val weekLoad: Int,
    /** Against the seven days before; null with nothing to compare. */
    val weekChangePercent: Int?,
    val monotony: Double?,
    val strain: Double?,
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

/** The physical report of one athlete; without the guardian's declaration it is locked and empty. */
data class PhysicalReportResponse(
    val athleteId: UUID,
    val name: String,
    val consent: Boolean,
    /** Whether every season is shown, or only those of the coach's own teams. */
    val allSeasons: Boolean,
    val attendance: AttendanceStatsResponse?,
    val load: LoadStatsResponse?,
    val sessions: List<SessionPointResponse>,
    val metrics: List<MetricSeriesResponse>,
    val injuries: List<InjuryResponse>,
)

data class MetricResponse(
    val id: UUID,
    val code: String,
    val name: String,
    val unit: String?,
    val higherIsBetter: Boolean,
    val builtin: Boolean,
)

data class MetricRequest(
    @field:Size(max = 80)
    val name: String? = null,
    @field:Size(max = 20)
    val unit: String? = null,
    val higherIsBetter: Boolean? = null,
)

data class AssessmentValueDto(
    val athleteId: UUID? = null,
    val metricId: UUID? = null,
    val value: java.math.BigDecimal? = null,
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
)

data class OpenInjuryResponse(
    val id: UUID,
    val startedOn: LocalDate,
    val description: String?,
    val expectedReturn: LocalDate?,
)

/** One squad athlete as the physical tab shows them. */
data class PhysicalAthleteResponse(
    val athleteId: UUID,
    val name: String,
    val jerseyNumber: Int?,
    val birthDate: LocalDate,
    /** Whether the guardian lets the club record this athlete's physical data. */
    val consent: Boolean,
    val injury: OpenInjuryResponse?,
    /** Null without consent and below the age these numbers are shown. */
    val weekLoad: Int?,
    val weekChangePercent: Int?,
    /** Null without consent and for escalões that don't show it. */
    val maturity: MaturityResponse?,
)

/** One thing the coach should look at, with where to go to do it. */
data class CoachTodoResponse(
    /**
     * ATTENDANCE_MISSING, CALL_UP_MISSING, RESULT_MISSING, INJURY_OPEN, GROWTH_DUE or PROFILE_INCOMPLETE.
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
