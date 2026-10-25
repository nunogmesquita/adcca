package pt.adcca.repository

import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.AthleteEvent

interface AthleteEventRepository : JpaRepository<AthleteEvent, UUID> {
    fun findByAthleteIdOrderByCreatedAtDesc(athleteId: UUID): List<AthleteEvent>
}
