package pt.adcca.controller

import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.RestController
import pt.adcca.model.toResponse
import pt.adcca.service.ActivityService

@RestController
@RequestMapping("/api/v1/activities")
class ActivityController(
    private val activityService: ActivityService
) {

    @GetMapping
    fun getActivities(
        @RequestParam(required = false, defaultValue = "2026/2027") season: String
    ): List<ActivityResponse> {
        return activityService.getActivitiesBySeason(season).map { it.toResponse() }
    }
}

data class ActivityResponse(
    val id: String,
    val sport: String,
    val level: String,
    val season: String,
    val days: String,
    val schedule: List<String>,
    val coach: String?,
    val price: String,
    val location: String,
    val type: String,
    val birthYears: List<Int>,
    val schoolYears: List<String>,
    val startDate: String?,
    val note: String?,
)
