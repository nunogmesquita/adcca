package pt.adcca.service

import java.util.UUID
import org.springframework.security.core.context.SecurityContextHolder
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import org.springframework.web.context.request.RequestContextHolder
import org.springframework.web.context.request.ServletRequestAttributes
import pt.adcca.error.ForbiddenException
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.TeamAthleteRepository
import pt.adcca.repository.TeamRepository
import pt.adcca.repository.findActiveName

/**
 * What a coach sees through the read-only admin routes the coach panel uses (Atletas, Encarregados,
 * Horários, Atividades): the teams they are on the staff of this season (or, with none, in the latest
 * season they had any), those teams' activities, the athletes rostered on them, and those athletes'
 * parents. Team pages stay readable for every team of the sports they coach (see [CoachTeamAccess]).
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
    private val teamRepository: TeamRepository,
    private val teamAthleteRepository: TeamAthleteRepository,
    private val athleteRepository: AthleteRepository,
    private val seasonRepository: SeasonRepository,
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
        // Team pages stay readable across the coach's sports; the lists hold only their own teams'.
        val teamIds = teamRepository.findReadableIdsByCoachId(coachId).toSet()
        val own = ownTeams(coachId)
        if (own.isEmpty()) return CoachScope(emptySet(), teamIds, emptySet(), emptySet())
        val activityIds = teamRepository.findActivityIdsByIdIn(own).toSet()
        val athleteIds = teamAthleteRepository.findActiveAthleteIdsByTeamIdIn(own).toSet()
        val parentIds = when {
            athleteIds.isEmpty() -> emptySet()
            else -> athleteRepository.findParentIdsByIdIn(athleteIds).toSet()
        }
        return CoachScope(activityIds, teamIds, athleteIds, parentIds)
    }

    /** The coach's teams of the active season; with none there, those of the latest season they had. */
    private fun ownTeams(coachId: UUID): Set<UUID> {
        val staffed = teamRepository.findStaffedByCoachId(coachId)
        if (staffed.isEmpty()) return emptySet()
        val active = seasonRepository.findActiveName()
        val season = active?.takeIf { name -> staffed.any { it.activity.season == name } }
            ?: staffed.maxOf { it.activity.season }
        return staffed.filter { it.activity.season == season }.mapNotNull { it.id }.toSet()
    }

    companion object {
        /** Sent by the coach panel on every request; absent from the admin panel and the public site. */
        const val PANEL_HEADER = "X-Panel"
        const val COACH_PANEL = "coach"
        private const val ADMIN = "ROLE_ADMIN"
        private const val COACH = "ROLE_COACH"
    }
}
