package pt.adcca.controller

import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.ActivityGroupResponse
import pt.adcca.controller.dto.ScheduleOptionResponse
import pt.adcca.controller.dto.ScheduleSlotPublicResponse
import pt.adcca.controller.dto.SchoolYearPublicResponse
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
     * Returns activities grouped by sport + levelGroup for the enrollment form.
     * Activities with the same sport + levelGroup are condensed into one entry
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
        .groupBy { "${it.sport}::${it.level.groupKey}" }
        .map { (_, group) ->
            val first = group.first()
            ActivityGroupResponse(
                sport = first.sport,
                sportKey = first.sport,
                levelGroup = first.level.groupKey,
                levelDisplayName = deriveLevelDisplayName(group),
                program = first.program.displayName,
                programKey = first.program.name,
                price = first.price.toDouble(),
                location = first.location.displayName,
                birthYears = group.flatMap { it.birthYears }.distinct().sorted(),
                schoolYears = group.flatMap { it.schoolYears }.distinct().mapNotNull { yearStr ->
                    runCatching { SchoolYear.valueOf(yearStr) }.getOrNull()
                }.map { SchoolYearPublicResponse(key = it.name, displayName = it.displayName) },
                scheduleOptions = group.map { activity ->
                    ScheduleOptionResponse(
                        slots = activity.schedule.map { slot ->
                            ScheduleSlotPublicResponse(
                                weekday = slot.weekday.displayName,
                                weekdayKey = slot.weekday.name,
                                startTime = slot.startTime,
                                endTime = slot.endTime,
                            )
                        },
                    )
                },
                note = group.mapNotNull { it.note }.firstOrNull(),
                insuranceFee = first.insuranceFee?.toDouble(),
                annualEnrollmentFee = first.annualEnrollmentFee?.toDouble(),
            )
        }
}

/**
 * Derives a clean display name for the level group.
 * If all activities share the same level name prefix (e.g. "Infantis A/B/C"),
 * returns the common part ("Infantis"). Otherwise, returns the first level name.
 */
private fun deriveLevelDisplayName(group: List<Activity>): String {
    val names = group.map { it.level.name }.distinct()
    if (names.size == 1) return names.first()

    // Find common prefix (e.g. "Infantis " from "Infantis A", "Infantis B", "Infantis C")
    val commonPrefix = names.reduce { acc, s ->
        acc.commonPrefixWith(s)
    }.trimEnd()

    return commonPrefix.ifEmpty { names.first() }
}

// --- Full activity response (for admin/schedules) ---

data class ActivityResponse(
    val id: String,
    val sport: String,
    val sportKey: String,
    val level: String,
    val levelGroupKey: String,
    val season: String,
    val schedule: List<ScheduleSlotResponse>,
    val coach: String?,
    val price: Double,
    val location: String,
    val locationKey: String,
    val program: String,
    val programKey: String,
    val birthYears: List<Int>,
    val schoolYears: List<SchoolYearResponse>,
    val startDate: String?,
    val note: String?,
    val insuranceFee: Double?,
    val annualEnrollmentFee: Double?,
    val enrolledAthleteCount: Int = 0,
)

data class ScheduleSlotResponse(
    val weekday: String,
    val weekdayKey: String,
    val startTime: String,
    val endTime: String,
)

data class SchoolYearResponse(
    val key: String,
    val displayName: String,
)

private fun Activity.toResponse() = ActivityResponse(
    id = id.toString(),
    sport = sport,
    sportKey = sport,
    level = level.name,
    levelGroupKey = level.groupKey,
    season = season,
    schedule = schedule.sortedWith(compareBy({ it.weekday.ordinal }, { it.startTime })).map { it.toResponse() },
    coach = coach?.name,
    price = price.toDouble(),
    location = location.displayName,
    locationKey = location.name,
    program = program.displayName,
    programKey = program.name,
    birthYears = birthYears,
    schoolYears = schoolYears.mapNotNull { yearStr ->
        runCatching { SchoolYear.valueOf(yearStr) }.getOrNull()
    }.map { SchoolYearResponse(key = it.name, displayName = it.displayName) },
    startDate = startDate?.toString(),
    note = note,
    insuranceFee = insuranceFee?.toDouble(),
    annualEnrollmentFee = annualEnrollmentFee?.toDouble(),
)

private fun ScheduleSlot.toResponse() = ScheduleSlotResponse(
    weekday = weekday.displayName,
    weekdayKey = weekday.name,
    startTime = startTime,
    endTime = endTime,
)
