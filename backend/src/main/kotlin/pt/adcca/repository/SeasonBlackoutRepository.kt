package pt.adcca.repository

import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.SeasonBlackout

interface SeasonBlackoutRepository : JpaRepository<SeasonBlackout, UUID> {

    /** The days one team skips. */
    fun findByTeamIdOrderByStartDate(teamId: UUID): List<SeasonBlackout>
}
