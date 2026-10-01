package pt.adcca.repository

import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.AthleteClinicalStatus

interface AthleteClinicalStatusRepository : JpaRepository<AthleteClinicalStatus, UUID> {

    fun findByTeamId(teamId: UUID): List<AthleteClinicalStatus>

    fun findByTeamIdAndAthleteId(teamId: UUID, athleteId: UUID): AthleteClinicalStatus?

    fun deleteByTeamIdAndAthleteId(teamId: UUID, athleteId: UUID)
}
