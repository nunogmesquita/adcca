package pt.adcca.controller

import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.RestController
import pt.adcca.model.Activity
import pt.adcca.model.ScheduleSlot
import pt.adcca.model.enums.SchoolYear
import pt.adcca.service.ActivityService

@RestController
@RequestMapping("/api/v1/activities")
class ActivityController(
    private val activityService: ActivityService,
) {

    @GetMapping
    fun getActivities(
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

data class ActivityResponse(
    val id: String,
    val code: String,
    val sport: String,
    val sportKey: String,
    val level: String,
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
    code = code,
    sport = sport.displayName,
    sportKey = sport.name,
    level = level.name,
    season = season,
    schedule = schedule.map { it.toResponse() },
    coach = coach,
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
)

private fun ScheduleSlot.toResponse() = ScheduleSlotResponse(
    weekday = weekday.displayName,
    weekdayKey = weekday.name,
    startTime = startTime,
    endTime = endTime,
)
