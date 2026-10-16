package pt.adcca.repository

import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.SeasonBlackout
import pt.adcca.model.enums.BlackoutKind

interface SeasonBlackoutRepository : JpaRepository<SeasonBlackout, UUID> {

    /** Club-wide blackouts of a season, plus those of one team. */
    fun findBySeasonAndTeamIdIsNullOrderByStartDate(season: String): List<SeasonBlackout>

    fun findByTeamIdOrderByStartDate(teamId: UUID): List<SeasonBlackout>

    fun existsBySeasonAndKindAndTeamIdIsNull(season: String, kind: BlackoutKind): Boolean
}
