package pt.adcca.controller

import java.util.UUID
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.ActivityGroupResponse
import pt.adcca.controller.dto.ActivityPublicResponse
import pt.adcca.controller.dto.ScheduleOptionResponse
import pt.adcca.controller.dto.ScheduleSlotPublicResponse
import pt.adcca.controller.dto.toPublicResponse
import pt.adcca.controller.dto.validSchoolYears
import pt.adcca.model.Activity
import pt.adcca.service.ActivityEnrollmentCounts
import pt.adcca.service.ActivityService
import pt.adcca.service.TeamTimetable
import pt.adcca.service.TeamTimetableService

@RestController
@RequestMapping("/api/v1/activities")
class ActivityController(
    private val activityService: ActivityService,
    private val teamTimetableService: TeamTimetableService,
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
        val ids = activities.mapNotNull { it.id }
        return groupActivities(
            activities,
            activityService.enrollmentCounts(ids),
            teamTimetableService.splitByTeam(ids),
        )
    }

    /**
     * Returns the full (non-grouped) activity list — used by admin and schedules page.
     */
    @GetMapping("/all")
    fun getAllActivities(
        @RequestParam(required = false) season: String?,
    ): List<ActivityPublicResponse> {
        val activities = if (season != null) {
            activityService.getActivitiesBySeason(season)
        } else {
            activityService.getActivitiesForActiveSeason()
        }
        return activities.map { it.toPublicResponse() }
    }
}

private fun groupActivities(
    activities: List<Activity>,
    counts: Map<UUID, ActivityEnrollmentCounts>,
    teamTimetables: Map<UUID, List<TeamTimetable>> = emptyMap(),
): List<ActivityGroupResponse> {
    return activities
        .groupBy { "${it.sport}::${it.level}" }
        .map { (_, group) ->
            val first = group.first()
            val fullOnes = group.filter { it.isFull(counts[it.id]?.enrolled ?: 0) }
            ActivityGroupResponse(
                sport = first.sport,
                level = first.level,
                program = first.program,
                price = first.price.toDouble(),
                location = first.location,
                birthYears = group.flatMap { it.birthYears }.distinct().sorted(),
                schoolYears = group.flatMap { it.validSchoolYears() }.distinct(),
                scheduleOptions = group.flatMap { activity ->
                    // Teams on their own days are shown one by one rather than as the activity's sum.
                    teamTimetables[activity.id]
                        ?.map { ScheduleOptionResponse(slots = it.slots.map(::publicSlot), team = it.teamName) }
                        ?: listOf(ScheduleOptionResponse(slots = activity.schedule.map(::publicSlot)))
                },
                note = group.firstNotNullOfOrNull { it.note },
                insuranceFee = first.insuranceFee?.toDouble(),
                annualEnrollmentFee = first.annualEnrollmentFee?.toDouble(),
                full = fullOnes.size == group.size,
                waitlistEnabled = fullOnes.isNotEmpty() && fullOnes.all { it.waitlistEnabled },
            )
        }
}

private fun publicSlot(slot: pt.adcca.model.ScheduleSlot) = ScheduleSlotPublicResponse(
    weekday = slot.weekday.name,
    startTime = slot.startTime,
    endTime = slot.endTime,
)

private fun Activity.isFull(enrolled: Int): Boolean = maxAthletes?.let { enrolled >= it } ?: false
