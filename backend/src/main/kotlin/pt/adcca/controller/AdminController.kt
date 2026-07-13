package pt.adcca.controller

import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.RestController
import pt.adcca.model.Activity
import pt.adcca.model.enums.SchoolYear
import pt.adcca.service.ActivityService
import java.util.UUID

@RestController
@RequestMapping("/api/v1/admin")
class AdminController(
    private val activityService: ActivityService,
) {

    // --- Activities ---

    @GetMapping("/activities")
    fun listActivities(
        @RequestParam(required = false, defaultValue = "2026/2027") season: String,
    ): List<ActivityResponse> {
        return activityService.getActivitiesBySeason(season).map { it.toAdminResponse() }
    }

    @GetMapping("/activities/{id}")
    fun getActivity(@PathVariable id: UUID): ActivityResponse {
        return activityService.getActivityById(id).toAdminResponse()
    }

    // --- Enrollments ---

    @GetMapping("/enrollments")
    fun listEnrollments(
        @RequestParam(required = false, defaultValue = "2026/2027") season: String,
    ): List<EnrollmentSubmissionAdminResponse> {
        return activityService.getEnrollmentsBySeason(season)
    }
}

private fun Activity.toAdminResponse() = ActivityResponse(
    id = id.toString(),
    code = code,
    sport = sport.displayName,
    sportKey = sport.name,
    level = level.name,
    season = season,
    schedule = schedule.map {
        ScheduleSlotResponse(
            weekday = it.weekday.displayName,
            weekdayKey = it.weekday.name,
            startTime = it.startTime,
            endTime = it.endTime,
        )
    },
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

data class EnrollmentSubmissionAdminResponse(
    val id: String,
    val athleteName: String,
    val parentName: String,
    val parentEmail: String,
    val season: String,
    val activityCodes: List<String>,
    val hasSibling: Boolean,
    val isCoachChild: Boolean,
    val createdAt: String,
)
