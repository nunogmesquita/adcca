package pt.adcca.controller.dto

import jakarta.validation.Valid
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.NotEmpty
import jakarta.validation.constraints.NotNull
import jakarta.validation.constraints.Pattern
import jakarta.validation.constraints.Positive
import jakarta.validation.constraints.Size
import java.math.BigDecimal
import java.time.LocalDate
import pt.adcca.error.Messages
import pt.adcca.model.Activity
import pt.adcca.model.enums.CourtShare
import pt.adcca.model.enums.SchoolYear
import pt.adcca.model.enums.Weekday
import pt.adcca.model.ScheduleSlot

data class CreateActivityRequest(
    @field:NotBlank(message = Messages.SEASON_REQUIRED)
    val season: String,

    @field:NotBlank(message = Messages.SPORT_REQUIRED)
    val sport: String,

    @field:NotBlank(message = Messages.LEVEL_REQUIRED)
    val level: String,

    @field:NotEmpty(message = Messages.ACTIVITY_SCHEDULE_REQUIRED)
    var schedule: List<@Valid ScheduleSlotRequest>,

    val coachId: String? = null,

    /** Name of the equipment kit athletes of this activity buy; null for none. */
    val kitName: String? = null,

    @field:NotNull(message = Messages.PRICE_REQUIRED)
    @field:Positive(message = Messages.PRICE_POSITIVE)
    var price: BigDecimal,

    @field:NotBlank(message = Messages.ACTIVITY_LOCATION_REQUIRED)
    val location: String,

    @field:NotBlank(message = Messages.ACTIVITY_PROGRAM_REQUIRED)
    val program: String,

    val birthYears: List<Int> = emptyList(),
    val schoolYears: List<String> = emptyList(),
    val startDate: LocalDate? = null,

    @field:Size(max = 500)
    val note: String? = null,

    @field:Positive(message = Messages.ACTIVITY_INSURANCE_FEE_POSITIVE)
    val insuranceFee: BigDecimal? = null,

    @field:Positive(message = Messages.ACTIVITY_ENROLLMENT_FEE_POSITIVE)
    val annualEnrollmentFee: BigDecimal? = null,

    @field:Size(max = 500)
    val whatsappGroupLink: String? = null,

    @field:Size(max = 500)
    val googleCalendarLink: String? = null,

    @field:Positive(message = Messages.ACTIVITY_MAX_ATHLETES_POSITIVE)
    val maxAthletes: Int? = null,

    val waitlistEnabled: Boolean = false,
)

data class UpdateActivityRequest(
    @field:NotBlank(message = Messages.LEVEL_REQUIRED)
    val level: String,

    @field:NotEmpty(message = Messages.ACTIVITY_SCHEDULE_REQUIRED)
    var schedule: List<@Valid ScheduleSlotRequest>,

    val coachId: String? = null,

    /** Name of the equipment kit athletes of this activity buy; null for none. */
    val kitName: String? = null,

    @field:NotNull(message = Messages.PRICE_REQUIRED)
    @field:Positive(message = Messages.PRICE_POSITIVE)
    var price: BigDecimal,

    @field:NotBlank(message = Messages.ACTIVITY_LOCATION_REQUIRED)
    val location: String,

    @field:NotBlank(message = Messages.ACTIVITY_PROGRAM_REQUIRED)
    val program: String,

    val birthYears: List<Int> = emptyList(),
    val schoolYears: List<String> = emptyList(),
    val startDate: LocalDate? = null,

    @field:Size(max = 500)
    val note: String? = null,

    @field:Positive(message = Messages.ACTIVITY_INSURANCE_FEE_POSITIVE)
    val insuranceFee: BigDecimal? = null,

    @field:Positive(message = Messages.ACTIVITY_ENROLLMENT_FEE_POSITIVE)
    val annualEnrollmentFee: BigDecimal? = null,

    @field:Size(max = 500)
    val whatsappGroupLink: String? = null,

    @field:Size(max = 500)
    val googleCalendarLink: String? = null,

    @field:Positive(message = Messages.ACTIVITY_MAX_ATHLETES_POSITIVE)
    val maxAthletes: Int? = null,

    val waitlistEnabled: Boolean = false,
)

data class ScheduleSlotRequest(
    val weekday: String,

    @field:Pattern(regexp = TIME_PATTERN, message = Messages.ACTIVITY_SCHEDULE_TIME_INVALID)
    val startTime: String,

    @field:Pattern(regexp = TIME_PATTERN, message = Messages.ACTIVITY_SCHEDULE_TIME_INVALID)
    val endTime: String,

    val courtShare: CourtShare? = null,
)

fun ScheduleSlotRequest.toSlot() = ScheduleSlot(Weekday.valueOf(weekday), startTime, endTime, courtShare)

private const val TIME_PATTERN = "^([01]\\d|2[0-3]):[0-5]\\d$"

data class WhatsAppLinkResponse(
    val activityId: String,
    val sport: String,
    val level: String,
    val season: String,
    val whatsappGroupLink: String?,
)

data class UpdateWhatsAppLinkRequest(
    @field:Size(max = 500)
    val whatsappGroupLink: String?,
)

/** An activity's Google Calendar, for the admin's Configurações list. */
data class CalendarLinkResponse(
    val activityId: String,
    val sport: String,
    val level: String,
    val season: String,
    val googleCalendarLink: String?,
)

data class UpdateCalendarLinkRequest(
    @field:Size(max = 500)
    val googleCalendarLink: String?,
)

data class CreateSeasonRequest(
    @field:NotBlank(message = Messages.NAME_REQUIRED)
    val name: String,

    val copyFromSeason: String? = null,
    val activityIdsToCopy: List<String>? = null,
)

data class SeasonResponse(
    val id: String,
    val name: String,
    val isActive: Boolean,
)

/** What a delete would also remove; [confirmationName] is what the admin types when [hasHistory]. */
data class DeletionImpactResponse(
    val confirmationName: String,
    val enrollments: Int,
    val teams: Int,
    val events: Int,
    val attendance: Int,
    val invoiceLines: Int,
    val hasHistory: Boolean,
) {
    companion object {
        fun of(name: String, impact: pt.adcca.service.DeletionImpact) = DeletionImpactResponse(
            confirmationName = name,
            enrollments = impact.enrollments,
            teams = impact.teams,
            events = impact.events,
            attendance = impact.attendance,
            invoiceLines = impact.invoiceLines,
            hasHistory = impact.hasHistory,
        )
    }
}

data class DeleteActivityResponse(
    val deleted: Boolean,
    val enrollmentCount: Int,
    val message: String,
)

data class EnrollmentSubmissionAdminResponse(
    val id: String,
    val athleteId: String,
    val season: String,
    val createdAt: String,
    /** Made by the club, so it is nothing a parent sent and Inscrições leaves it out. */
    val byClub: Boolean,
    /** Its activities as they are today. */
    val selections: List<EnrollmentSelectionAdmin>,
    /** What the parent sent, as the SubmissionSnapshot kept it; as it is now when no copy was kept. */
    val sent: Map<String, Any?>,
)

data class EnrollmentSelectionAdmin(
    val enrollmentId: String,
    val sport: String,
    val level: String,
    /** ACTIVE, WAITLISTED, CANCELLED or COMPLETED. */
    val status: String,
)

// --- Activity Enrolled Athletes ---

data class ActivityEnrolledAthleteResponse(
    val athleteId: String,
    val athleteName: String,
    val birthDate: String,
    val gender: String,
    val schoolYear: String?,
    val parentName: String,
    val parentEmail: String,
    val enrollmentId: String,
    val enrollmentStatus: String,
    val suspended: Boolean = false,
)

/** Full activity: the public schedules page and, with counts and the WhatsApp link, the admin. */
data class ActivityResponse(
    val id: String,
    val sport: String,
    val level: String,
    val season: String,
    val schedule: List<ScheduleSlotResponse>,
    val coach: String?,
    val coachId: String? = null,
    val kitName: String? = null,
    val price: BigDecimal,
    val location: String,
    val program: String,
    val birthYears: List<Int>,
    val schoolYears: List<String>,
    val startDate: String?,
    val note: String?,
    val insuranceFee: BigDecimal?,
    val annualEnrollmentFee: BigDecimal?,
    val whatsappGroupLink: String? = null,
    val googleCalendarLink: String? = null,
    val enrolledAthleteCount: Int = 0,
    val suspendedAthleteCount: Int = 0,
    val maxAthletes: Int? = null,
    val waitlistEnabled: Boolean = false,
    val waitlistedAthleteCount: Int = 0,
)

data class ScheduleSlotResponse(
    val weekday: String,
    val startTime: String,
    val endTime: String,
    val courtShare: CourtShare? = null,
)

/** Admin view: includes the WhatsApp group invite and the enrollment counts. */
fun Activity.toAdminResponse(
    enrolledAthleteCount: Int = 0,
    suspendedAthleteCount: Int = 0,
    waitlistedAthleteCount: Int = 0,
) = ActivityResponse(
    id = id.toString(),
    sport = sport,
    level = level,
    season = season,
    schedule = schedule.sortedWith(compareBy({ it.weekday.ordinal }, { it.startTime })).map {
        ScheduleSlotResponse(
            weekday = it.weekday.name,
            startTime = it.startTime,
            endTime = it.endTime,
            courtShare = it.courtShare,
        )
    },
    coach = coach?.name,
    coachId = coach?.id?.toString(),
    kitName = kit?.name,
    price = price,
    location = location,
    program = program,
    birthYears = birthYears,
    schoolYears = validSchoolYears(),
    startDate = startDate?.toString(),
    note = note,
    insuranceFee = insuranceFee,
    annualEnrollmentFee = annualEnrollmentFee,
    whatsappGroupLink = whatsappGroupLink,
    googleCalendarLink = googleCalendarLink,
    enrolledAthleteCount = enrolledAthleteCount,
    suspendedAthleteCount = suspendedAthleteCount,
    maxAthletes = maxAthletes,
    waitlistEnabled = waitlistEnabled,
    waitlistedAthleteCount = waitlistedAthleteCount,
)

/**
 * An activity as the public Horários page shows it. Only what visitors see: no coach id, kit,
 * WhatsApp invite, capacity or enrolment counts, so a field added to the admin view never
 * becomes public by accident.
 */
data class ActivityPublicResponse(
    val id: String,
    val sport: String,
    val level: String,
    val season: String,
    val schedule: List<ScheduleSlotResponse>,
    val coach: String?,
    val price: BigDecimal,
    val location: String,
    val program: String,
    val birthYears: List<Int>,
    val schoolYears: List<String>,
    val startDate: String?,
    val note: String?,
    val insuranceFee: BigDecimal?,
    val annualEnrollmentFee: BigDecimal?,
)

fun Activity.toPublicResponse(): ActivityPublicResponse = toAdminResponse().let {
    ActivityPublicResponse(
        id = it.id,
        sport = it.sport,
        level = it.level,
        season = it.season,
        schedule = it.schedule,
        coach = it.coach,
        price = it.price,
        location = it.location,
        program = it.program,
        birthYears = it.birthYears,
        schoolYears = it.schoolYears,
        startDate = it.startDate,
        note = it.note,
        insuranceFee = it.insuranceFee,
        annualEnrollmentFee = it.annualEnrollmentFee,
    )
}

/** The activity's school years that are still valid [SchoolYear] names (stale values are dropped). */
fun Activity.validSchoolYears(): List<String> =
    schoolYears.mapNotNull { runCatching { SchoolYear.valueOf(it) }.getOrNull()?.name }
