package pt.adcca.controller

import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.ActivityGroupResponse
import pt.adcca.controller.dto.ActivityResponse
import pt.adcca.controller.dto.ScheduleOptionResponse
import pt.adcca.controller.dto.ScheduleSlotPublicResponse
import pt.adcca.controller.dto.toPublicResponse
import pt.adcca.controller.dto.validSchoolYears
import pt.adcca.model.Activity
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
        return activities.map { it.toPublicResponse() }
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
                schoolYears = group.flatMap { it.validSchoolYears() }.distinct(),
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
