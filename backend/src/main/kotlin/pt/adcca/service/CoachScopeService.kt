package pt.adcca.service

import java.util.UUID
import org.springframework.security.core.context.SecurityContextHolder
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.error.ForbiddenException
import pt.adcca.model.EnrollmentStatus
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.TeamAthleteRepository
import pt.adcca.repository.TeamRepository

/**
 * What a coach may see through the read-only admin routes the coach panel uses: the activities
 * they coach or whose teams they belong to, those activities' teams, the athletes enrolled in or
 * rostered on them, and those athletes' parents.
 */
data class CoachScope(
    val activityIds: Set<UUID>,
    val teamIds: Set<UUID>,
    val athleteIds: Set<UUID>,
    val parentIds: Set<UUID>,
) {
    fun requireActivity(id: UUID) = require(id in activityIds)
    fun requireTeam(id: UUID) = require(id in teamIds)
    fun requireAthlete(id: UUID) = require(id in athleteIds)
    fun requireParent(id: UUID) = require(id in parentIds)

    private fun require(visible: Boolean) {
        if (!visible) throw ForbiddenException(OUT_OF_SCOPE)
    }

    companion object {
        const val OUT_OF_SCOPE = "Este registo não pertence às suas equipas"
        val EMPTY = CoachScope(emptySet(), emptySet(), emptySet(), emptySet())
    }
}

@Service
class CoachScopeService(
    private val coachAuthService: CoachAuthService,
    private val activityRepository: ActivityRepository,
    private val teamRepository: TeamRepository,
    private val enrollmentRepository: EnrollmentRepository,
    private val teamAthleteRepository: TeamAthleteRepository,
    private val athleteRepository: AthleteRepository,
) {

    /**
     * The current caller's scope, or null when the caller is an admin and sees everything.
     * Anything that is not ADMIN is restricted (fails closed): a coach gets their own scope, any
     * other caller an empty one.
     */
    @Transactional(readOnly = true)
    fun currentScope(): CoachScope? {
        val authentication = SecurityContextHolder.getContext().authentication
        val roles = authentication?.authorities?.map { it.authority }.orEmpty()
        return when {
            ADMIN in roles -> null
            COACH in roles -> scopeOf(coachAuthService.resolveCoach(authentication?.principal as? Jwt).id!!)
            else -> CoachScope.EMPTY
        }
    }

    private fun scopeOf(coachId: UUID): CoachScope {
        val coachedActivities = activityRepository.findIdsByCoachId(coachId)
        val teamActivities = teamRepository.findActivityIdsByCoachId(coachId)
        val activityIds = (coachedActivities + teamActivities).toSet()
        if (activityIds.isEmpty()) return CoachScope.EMPTY

        val teamIds = teamRepository.findIdsByActivityIdIn(activityIds).toSet()
        val athleteIds = buildSet {
            addAll(enrollmentRepository.findAthleteIdsByActivityIdInAndStatusIn(activityIds, VISIBLE_STATUSES))
            if (teamIds.isNotEmpty()) addAll(teamAthleteRepository.findAthleteIdsByTeamIdIn(teamIds))
        }
        val parentIds = when {
            athleteIds.isEmpty() -> emptySet()
            else -> athleteRepository.findParentIdsByIdIn(athleteIds).toSet()
        }
        return CoachScope(activityIds, teamIds, athleteIds, parentIds)
    }

    private companion object {
        const val ADMIN = "ROLE_ADMIN"
        const val COACH = "ROLE_COACH"
        val VISIBLE_STATUSES = listOf(EnrollmentStatus.ACTIVE, EnrollmentStatus.WAITLISTED)
    }
}
