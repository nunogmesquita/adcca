package pt.adcca.service

import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.error.BadRequestException
import pt.adcca.error.ForbiddenException
import pt.adcca.error.Messages
import pt.adcca.model.Team
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.TeamRepository
import pt.adcca.repository.findActiveName
import pt.adcca.repository.requireWithDetails

/** Whether a coach is opening a team to look at it or to change it. */
enum class TeamAccess { READ, WRITE }

/**
 * The one rule for which teams a coach may open, and what they may do there.
 *
 * - A coach's own teams are those they are staff on, plus every team of an activity they head.
 * - A coach reads every team, of any season, of a sport they have ever had a team of: their own and
 *   other coaches' alike, with the same pages.
 * - A coach changes only their own teams, and only from the active season on: a past season stays
 *   as it was left, read-only.
 *
 * The team must be loaded with its coaches and its activity's head coach
 * (`TeamRepository.findByIdWithDetails`); the scope queries in `TeamRepository` express the same rule.
 */
@Service
class CoachTeamAccess(
    private val teamRepository: TeamRepository,
    private val seasonRepository: SeasonRepository,
) {

    @Transactional(readOnly = true)
    fun canRead(team: Team, coachId: UUID): Boolean =
        isOwn(team, coachId) || team.activity.sport in teamRepository.findSportsEverCoachedBy(coachId)

    @Transactional(readOnly = true)
    fun canWrite(team: Team, coachId: UUID): Boolean = isOwn(team, coachId) && !isPast(team.activity.season)

    fun require(team: Team, coachId: UUID, access: TeamAccess) {
        when (access) {
            TeamAccess.READ -> if (!canRead(team, coachId)) throw ForbiddenException(FORBIDDEN)
            TeamAccess.WRITE -> if (!canWrite(team, coachId)) {
                throw ForbiddenException(if (canRead(team, coachId)) READ_ONLY else FORBIDDEN)
            }
        }
    }

    /**
     * The team [teamId], opened by a coach. A [feature] is a part of the portal that only some teams have, as
     * [TeamFeatures] says.
     */
    fun open(teamId: UUID, coachId: UUID, access: TeamAccess, feature: Feature? = null): Team {
        val team = teamRepository.requireWithDetails(teamId)
        require(team, coachId, access)
        if (feature != null && !TeamFeatures.of(team).allows(feature)) {
            throw BadRequestException(Messages.FEATURE_NOT_FOR_TEAM.format(team.activity.sport, team.activity.level))
        }
        return team
    }

    /** A season that ended before the active one began. With no active season nothing is past. */
    fun isPast(season: String): Boolean {
        val active = seasonRepository.findActiveName() ?: return false
        return CalendarRules.seasonStartYear(season) < CalendarRules.seasonStartYear(active)
    }

    companion object {
        const val FORBIDDEN = "Não tem permissão para aceder a esta equipa"
        const val READ_ONLY = "Esta equipa está só em consulta: não pode ser alterada."

        fun isOwn(team: Team, coachId: UUID): Boolean =
            team.coaches.any { it.id == coachId } || team.activity.coach?.id == coachId
    }
}
