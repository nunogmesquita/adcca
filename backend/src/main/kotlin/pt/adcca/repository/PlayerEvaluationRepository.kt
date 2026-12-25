package pt.adcca.repository

import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.PlayerEvaluation

interface PlayerEvaluationRepository : JpaRepository<PlayerEvaluation, UUID> {

    fun findByAthleteIdInAndSeason(athleteIds: Collection<UUID>, season: String): List<PlayerEvaluation>
}
