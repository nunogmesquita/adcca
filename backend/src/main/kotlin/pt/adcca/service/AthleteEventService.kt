package pt.adcca.service

import java.util.UUID
import org.springframework.security.core.context.SecurityContextHolder
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.model.ArchivedReason
import pt.adcca.model.AthleteEvent
import pt.adcca.model.AthleteEventType
import pt.adcca.repository.AthleteEventRepository

/** Records and reads an athlete's lifecycle history (archive, restore, guardian change, erasure). */
@Service
class AthleteEventService(
    private val athleteEventRepository: AthleteEventRepository,
) {

    /**
     * Records an event. [actor] defaults to the signed-in staff member ("admin:<email>"), or "system"
     * when nobody is signed in (schedulers, public flows that pass no actor).
     */
    @Transactional
    fun record(
        athleteId: UUID,
        type: AthleteEventType,
        reason: ArchivedReason? = null,
        details: Map<String, String?>? = null,
        actor: String? = null,
    ): AthleteEvent = athleteEventRepository.save(
        AthleteEvent(
            athleteId = athleteId,
            type = type,
            reason = reason,
            actor = actor ?: currentActor(),
            details = details,
        ),
    )

    @Transactional(readOnly = true)
    fun historyOf(athleteId: UUID): List<AthleteEvent> =
        athleteEventRepository.findByAthleteIdOrderByCreatedAtDesc(athleteId)

    companion object {
        const val SYSTEM = "system"

        fun parent(email: String) = "parent:${email.trim().lowercase()}"

        private fun currentActor(): String {
            val jwt = SecurityContextHolder.getContext().authentication?.principal as? Jwt ?: return SYSTEM
            return jwt.getClaimAsString("email")?.let { "admin:$it" } ?: "admin:${jwt.subject}"
        }
    }
}
