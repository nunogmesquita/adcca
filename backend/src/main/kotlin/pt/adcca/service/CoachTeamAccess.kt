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

    /** Opens a team for a part of the portal that only some teams have, as [TeamFeatures] says. */
    fun requireFeature(team: Team, coachId: UUID, feature: Feature) {
        require(team, coachId)
        if (!TeamFeatures.of(team).allows(feature)) {
            throw BadRequestException(Messages.FEATURE_NOT_FOR_TEAM.format(team.activity.sport, team.activity.level))
        }
    }
}
