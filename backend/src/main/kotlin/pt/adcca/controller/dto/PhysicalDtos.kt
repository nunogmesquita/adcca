package pt.adcca.controller.dto

import jakarta.validation.Valid
import jakarta.validation.constraints.Max
import jakarta.validation.constraints.Min
import jakarta.validation.constraints.NotNull
import jakarta.validation.constraints.Size
import java.math.BigDecimal
import java.time.LocalDate
import java.util.UUID
import pt.adcca.model.enums.PlayerPosition
import pt.adcca.model.enums.TestWindow

private const val MAX_FRAME_RATE = 1000L
private const val MAX_METRIC_TEXT = 2000

/** The injured box: ticked or not, with a short note. */
data class InjuredRequest(
    @field:NotNull
    val injured: Boolean? = null,
    @field:Size(max = 500)
    val note: String? = null,
    /** The day it happened, for one reported from a game; today when left out. */
    val startedOn: LocalDate? = null,
)

/** The injury an athlete has now. */
data class OpenInjuryResponse(val startedOn: LocalDate, val note: String?)

data class AttendanceStatsResponse(val sessions: Int, val attended: Int, val percent: Int?)

data class AthleteAvailabilityResponse(
    /** Whether the caller sees every season, and with them the athlete's health. */
    val allSeasons: Boolean,
    /** Whether the coach may add to the athlete's health record (injuries, EMD, measures). */
    val canEdit: Boolean,
    /** Null when not injured. */
    val injury: OpenInjuryResponse?,
    /** This season's trainings. */
    val attendance: AttendanceStatsResponse,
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
