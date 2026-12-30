package pt.adcca.service

import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.TeamAthleteRepository
import pt.adcca.repository.TeamRepository
import pt.adcca.repository.findActiveName

/**
 * Which seasons of an athlete's history a coach may see, and whether they may add to it: only a coach
 * of the athlete's current squad on one of their own teams writes.
 */
data class HistoryScope(val allSeasons: Boolean, val seasons: Set<String>, val mayWrite: Boolean = false) {

    fun allows(season: String) = allSeasons || season in seasons

    companion object {
        /**
         * The admin sees everything and may write to it. The admin panel still shows the record
         * read-only; this keeps the coach panel open to an admin who also coaches.
         */
        val ALL = HistoryScope(true, emptySet(), mayWrite = true)
    }
}

/**
 * Who sees an athlete's physical and training history. A coach who may read a team the athlete was on
 * (see [CoachTeamAccess]) sees that season. When that team is of the active season and the athlete is
 * still actively on it, they see every season: the athlete's history follows the squad. Only the
 * coaches of that squad's own team may add to it. Anyone else sees nothing.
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
        val readable = teamRepository.findReadableIdsByCoachId(coachId).toSet()
        val shared = teamAthleteRepository.findByIdAthleteId(athleteId)
            .map { it.id.teamId }
            .filter { it in readable }
        if (shared.isEmpty()) return null
        val own = teamRepository.findAccessibleIdsByCoachId(coachId).toSet()
        val teams = teamRepository.findAllById(shared)
        val active = seasonRepository.findActiveName()
        val currentTeamIds = teams.filter { it.activity.season == active }.mapNotNull { it.id }
        val currentSquads = if (currentTeamIds.isEmpty()) {
            emptyList()
        } else {
            currentTeamIds.filter { athleteId in teamAthleteRepository.findActiveAthleteIdsByTeamIdIn(listOf(it)) }
        }
        return HistoryScope(
            allSeasons = currentSquads.isNotEmpty(),
            seasons = teams.map { it.activity.season }.toSet(),
            mayWrite = currentSquads.any { it in own },
        )
    }
}
