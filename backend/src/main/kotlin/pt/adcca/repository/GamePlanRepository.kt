package pt.adcca.repository

import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.GamePlan

interface GamePlanRepository : JpaRepository<GamePlan, UUID> {

    fun findByEventId(eventId: UUID): GamePlan?
}
