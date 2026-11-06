package pt.adcca.service

import java.util.UUID
import pt.adcca.error.BadRequestException
import pt.adcca.error.ForbiddenException
import pt.adcca.error.Messages
import pt.adcca.model.Team

/**
 * The one rule for which teams a coach may open: the teams they are staff on, plus every team of
 * an activity they head. A coach on one team never reaches the sibling teams of the same activity.
 *
 * The team must be loaded with its coaches and its activity's head coach
 * (`TeamRepository.findByIdWithDetails`); the scope queries in `TeamRepository` express the same rule.
 */
object CoachTeamAccess {
    const val FORBIDDEN = "Não tem permissão para aceder a esta equipa"

    fun canAccess(team: Team, coachId: UUID): Boolean =
        team.coaches.any { it.id == coachId } || team.activity.coach?.id == coachId

    fun require(team: Team, coachId: UUID) {
        if (!canAccess(team, coachId)) throw ForbiddenException(FORBIDDEN)
    }

    /** Opens a team for the planning, game and physical features, which only some sports have. */
    fun requireFullFeatures(team: Team, coachId: UUID) {
        require(team, coachId)
        if (!SportRules.hasFullCoachFeatures(team.activity.sport)) {
            throw BadRequestException(Messages.FULL_FEATURES_ONLY)
        }
    }
}
