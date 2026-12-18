package pt.adcca.service

import java.util.UUID
import org.springframework.security.core.context.SecurityContextHolder
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import org.springframework.web.context.request.RequestContextHolder
import org.springframework.web.context.request.ServletRequestAttributes
import pt.adcca.error.ForbiddenException
import pt.adcca.model.EnrollmentStatus
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.TeamAthleteRepository
import pt.adcca.repository.TeamRepository

/**
 * What a coach may see through the read-only admin routes the coach panel uses: the teams they may
 * read (see [CoachTeamAccess]: every team of the sports they have ever had a team of), the activities
 * those teams belong to or that they head, the athletes rostered on those teams (all enrolled athletes
 * of an activity they head), and those athletes' parents.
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
     * other caller an empty one. An admin who is also a coach and is working in the coach panel
     * (the panel says so with the [PANEL_HEADER] header) is held to their own teams there, as any
     * coach is; in the admin panel they still see everything.
     */
    @Transactional(readOnly = true)
    fun currentScope(): CoachScope? {
        val authentication = SecurityContextHolder.getContext().authentication
        val roles = authentication?.authorities?.map { it.authority }.orEmpty()
        return when {
            ADMIN in roles -> adminCoachScope(authentication?.principal as? Jwt)
            COACH in roles -> scopeOf(coachAuthService.resolveCoach(authentication?.principal as? Jwt).id!!)
            else -> CoachScope.EMPTY
        }
    }

    /** Null (everything) unless the admin is acting from the coach panel and is a coach themselves. */
    private fun adminCoachScope(jwt: Jwt?): CoachScope? {
        if (!actingAsCoach()) return null
        val coach = try {
            coachAuthService.resolveCoach(jwt)
        } catch (@Suppress("SwallowedException") e: ForbiddenException) {
            return null
        }
        return scopeOf(coach.id!!)
    }

    private fun actingAsCoach(): Boolean {
        val request = (RequestContextHolder.getRequestAttributes() as? ServletRequestAttributes)?.request
        return request?.getHeader(PANEL_HEADER) == COACH_PANEL
    }

    private fun scopeOf(coachId: UUID): CoachScope {
        val headedActivities = activityRepository.findIdsByCoachId(coachId).toSet()
        val teamIds = teamRepository.findReadableIdsByCoachId(coachId).toSet()
        val teamActivities = when {
            teamIds.isEmpty() -> emptySet()
            else -> teamRepository.findActivityIdsByIdIn(teamIds).toSet()
        }
        val activityIds = headedActivities + teamActivities
        if (activityIds.isEmpty()) return CoachScope.EMPTY

        val athleteIds = buildSet {
            if (headedActivities.isNotEmpty()) {
                addAll(enrollmentRepository.findAthleteIdsByActivityIdInAndStatusIn(headedActivities, VISIBLE_STATUSES))
            }
            if (teamIds.isNotEmpty()) addAll(teamAthleteRepository.findActiveAthleteIdsByTeamIdIn(teamIds))
        }
        val parentIds = when {
            athleteIds.isEmpty() -> emptySet()
            else -> athleteRepository.findParentIdsByIdIn(athleteIds).toSet()
        }
        return CoachScope(activityIds, teamIds, athleteIds, parentIds)
    }

    companion object {
        /** Sent by the coach panel on every request; absent from the admin panel and the public site. */
        const val PANEL_HEADER = "X-Panel"
        const val COACH_PANEL = "coach"
        private const val ADMIN = "ROLE_ADMIN"
        private const val COACH = "ROLE_COACH"
        private val VISIBLE_STATUSES = listOf(EnrollmentStatus.ACTIVE, EnrollmentStatus.WAITLISTED)
    }
}
