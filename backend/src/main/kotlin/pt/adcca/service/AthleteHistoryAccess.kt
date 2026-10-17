package pt.adcca.service

import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.TeamAthleteRepository
import pt.adcca.repository.TeamRepository

/** Which seasons of an athlete's history a coach may see. */
data class HistoryScope(val allSeasons: Boolean, val seasons: Set<String>) {

    fun allows(season: String) = allSeasons || season in seasons

    companion object {
        /** The admin reads everything. */
        val ALL = HistoryScope(true, emptySet())
    }
}

/**
 * Who sees an athlete's physical and training history. A coach of a team the athlete was on sees that
 * season. The coaches of the athlete's current squad, who have a team with the athlete still actively
 * enrolled, see every season: the athlete's history follows them. Anyone else sees nothing.
 */
@Service
class AthleteHistoryAccess(
    private val teamRepository: TeamRepository,
    private val teamAthleteRepository: TeamAthleteRepository,
    private val seasonRepository: SeasonRepository,
) {

    /** The coach's view of the athlete's history, or null when the athlete was never on their teams. */
    @Transactional(readOnly = true)
    fun scopeOf(coachId: UUID, athleteId: UUID): HistoryScope? {
        val accessible = teamRepository.findAccessibleIdsByCoachId(coachId).toSet()
        val shared = teamAthleteRepository.findByIdAthleteId(athleteId)
            .map { it.id.teamId }
            .filter { it in accessible }
        if (shared.isEmpty()) return null
        val teams = teamRepository.findAllById(shared)
        val active = seasonRepository.findByIsActiveTrue().orElse(null)?.name
        val currentTeamIds = teams.filter { it.activity.season == active }.mapNotNull { it.id }
        val renewed = currentTeamIds.isNotEmpty() &&
            athleteId in teamAthleteRepository.findActiveAthleteIdsByTeamIdIn(currentTeamIds)
        return HistoryScope(renewed, teams.map { it.activity.season }.toSet())
    }
}
