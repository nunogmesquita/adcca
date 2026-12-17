package pt.adcca.service

import java.util.UUID
import org.springframework.security.core.context.SecurityContextHolder
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.stereotype.Service
import pt.adcca.error.ForbiddenException
import pt.adcca.error.Messages

/** What the caller may do with an athlete's physical data: [coachId] is null for the admin. */
data class PhysicalAccess(val coachId: UUID?, val scope: HistoryScope)

/**
 * The admin reads everything and writes nothing. A coach reads the seasons [AthleteHistoryAccess] gives
 * them and writes only for athletes of the current squad of one of their own teams.
 */
@Service
class PhysicalAccessService(
    private val coachAuthService: CoachAuthService,
    private val historyAccess: AthleteHistoryAccess,
) {

    fun forReading(jwt: Jwt?, athleteId: UUID): PhysicalAccess {
        if (isAdmin()) return PhysicalAccess(null, HistoryScope.ALL)
        val coachId = coachAuthService.resolveCoach(jwt).id!!
        val scope = historyAccess.scopeOf(coachId, athleteId)
            ?: throw ForbiddenException(Messages.ATHLETE_HISTORY_FORBIDDEN)
        return PhysicalAccess(coachId, scope)
    }

    fun forWriting(jwt: Jwt?, athleteId: UUID): PhysicalAccess {
        val coachId = coachAuthService.resolveCoach(jwt).id!!
        val scope = historyAccess.scopeOf(coachId, athleteId)
        if (scope == null || !scope.mayWrite) throw ForbiddenException(Messages.ATHLETE_HISTORY_FORBIDDEN)
        return PhysicalAccess(coachId, scope)
    }

    /** Paperwork the admin records too: the coach's id, or null for the admin. */
    fun forPaperwork(jwt: Jwt?, athleteId: UUID): UUID? =
        if (isAdmin()) null else forWriting(jwt, athleteId).coachId

    /** Reads paperwork of the athlete's current squad: any coach who may read that squad's team. */
    fun forReadingPaperwork(jwt: Jwt?, athleteId: UUID) {
        if (!forReading(jwt, athleteId).scope.allSeasons) throw ForbiddenException(Messages.ATHLETE_HISTORY_FORBIDDEN)
    }

    private fun isAdmin(): Boolean =
        SecurityContextHolder.getContext().authentication?.authorities?.any { it.authority == "ROLE_ADMIN" } == true
}
