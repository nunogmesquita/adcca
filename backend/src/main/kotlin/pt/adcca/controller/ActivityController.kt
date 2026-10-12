package pt.adcca.controller

import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.ActivityGroupResponse
import pt.adcca.controller.dto.ScheduleOptionResponse
import pt.adcca.controller.dto.ScheduleSlotPublicResponse
import pt.adcca.model.Activity
import pt.adcca.model.ScheduleSlot
import pt.adcca.model.enums.SchoolYear
import pt.adcca.service.ActivityService

@RestController
@RequestMapping("/api/v1/activities")
class ActivityController(
    private val activityService: ActivityService,
) {

    /**
     * Returns activities grouped by sport + level for the enrollment form.
     * Activities with the same sport + level are condensed into one entry
     * with multiple schedule options.
     */
    @GetMapping
    fun getActivities(
        @RequestParam(required = false) season: String?,
    ): List<ActivityGroupResponse> {
        val activities = if (season != null) {
            activityService.getActivitiesBySeason(season)
        } else {
            activityService.getActivitiesForActiveSeason()
        }
        return groupActivities(activities)
    }

    /**
     * Returns the full (non-grouped) activity list — used by admin and schedules page.
     */
    @GetMapping("/all")
    fun getAllActivities(
        @RequestParam(required = false) season: String?,
    ): List<ActivityResponse> {
        val activities = if (season != null) {
            activityService.getActivitiesBySeason(season)
        } else {
            activityService.getActivitiesForActiveSeason()
        }
        return activities.map { it.toResponse() }
    }
}

private fun groupActivities(activities: List<Activity>): List<ActivityGroupResponse> {
    return activities
        .groupBy { "${it.sport}::${it.level}" }
        .map { (_, group) ->
            val first = group.first()
            ActivityGroupResponse(
                sport = first.sport,
                level = first.level,
                program = first.program,
                price = first.price.toDouble(),
                location = first.location,
                birthYears = group.flatMap { it.birthYears }.distinct().sorted(),
                schoolYears = group.flatMap { it.schoolYears }.distinct().mapNotNull { yearStr ->
                    runCatching { SchoolYear.valueOf(yearStr) }.getOrNull()
                }.map { it.name },
                scheduleOptions = group.map { activity ->
                    ScheduleOptionResponse(
                        slots = activity.schedule.map { slot ->
                            ScheduleSlotPublicResponse(
                                weekday = slot.weekday.name,
                                startTime = slot.startTime,
                                endTime = slot.endTime,
                            )
                        },
                    )
                },
                note = group.firstNotNullOfOrNull { it.note },
                insuranceFee = first.insuranceFee?.toDouble(),
                annualEnrollmentFee = first.annualEnrollmentFee?.toDouble(),
            )
        }
}

// --- Full activity response (for admin/schedules) ---

data class ActivityResponse(
    val id: String,
    val sport: String,
    val level: String,
    val season: String,
    val schedule: List<ScheduleSlotResponse>,
    val coach: String?,
    val price: Double,
    val location: String,
    val program: String,
    val birthYears: List<Int>,
    val schoolYears: List<String>,
    val startDate: String?,
    val note: String?,
    val insuranceFee: Double?,
    val annualEnrollmentFee: Double?,
    val whatsappGroupLink: String? = null,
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
)

private fun Activity.toResponse() = ActivityResponse(
    id = id.toString(),
    sport = sport,
    level = level,
    season = season,
    schedule = schedule.sortedWith(compareBy({ it.weekday.ordinal }, { it.startTime })).map { it.toResponse() },
    coach = coach?.name,
    price = price.toDouble(),
    location = location,
    program = program,
    birthYears = birthYears,
    schoolYears = schoolYears.mapNotNull { yearStr ->
        runCatching { SchoolYear.valueOf(yearStr) }.getOrNull()
    }.map { it.name },
    startDate = startDate?.toString(),
    note = note,
    insuranceFee = insuranceFee?.toDouble(),
    annualEnrollmentFee = annualEnrollmentFee?.toDouble(),
    // Public endpoint: the WhatsApp group invite is members-only and is never exposed here.
    maxAthletes = maxAthletes,
    waitlistEnabled = waitlistEnabled,
)

private fun ScheduleSlot.toResponse() = ScheduleSlotResponse(
    weekday = weekday.name,
    startTime = startTime,
    endTime = endTime,
)
