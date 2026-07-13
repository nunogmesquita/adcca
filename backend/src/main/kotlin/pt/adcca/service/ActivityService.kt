package pt.adcca.service

import org.springframework.stereotype.Service
import pt.adcca.model.Activity
import pt.adcca.repository.ActivityRepository

@Service
class ActivityService(
    private val activityRepository: ActivityRepository,
) {

    fun getActivitiesBySeason(season: String): List<Activity> {
        return activityRepository.findBySeason(season)
    }
}
