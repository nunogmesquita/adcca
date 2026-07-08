package pt.adcca.repository

import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.Activity
import java.util.UUID

interface ActivityRepository : JpaRepository<Activity, UUID> {
    fun findBySeason(season: String): List<Activity>
    fun findBySportAndSeason(sport: String, season: String): List<Activity>
}
