package pt.adcca.service

import java.util.UUID
import org.springframework.security.core.context.SecurityContextHolder
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.model.Activity
import pt.adcca.model.ArchivedReason
import pt.adcca.model.AthleteEvent
import pt.adcca.model.AthleteEventType
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentStatus
import pt.adcca.repository.AthleteEventRepository

/**
 * Records and reads an athlete's history: archive, restore, guardian change, erasure, and the
 * activities added, changed and removed.
 */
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

    /** The athlete joined the activity of [enrollment], or its waiting list. */
    @Transactional
    fun activityAdded(enrollment: Enrollment, actor: String? = null) =
        recordActivity(AthleteEventType.ACTIVITY_ADDED, enrollment, actor)

    /** The athlete leaves the activity of [enrollment]; to call before it is cancelled. */
    @Transactional
    fun activityRemoved(enrollment: Enrollment, actor: String? = null) =
        recordActivity(AthleteEventType.ACTIVITY_REMOVED, enrollment, actor)

    private fun recordActivity(type: AthleteEventType, enrollment: Enrollment, actor: String?) = record(
        enrollment.athlete.id!!,
        type,
        details = mapOf("activity" to nameOf(enrollment.activity)) +
            placeIn(enrollment.activity, waitlisted = enrollment.status == EnrollmentStatus.WAITLISTED),
        actor = actor,
    )

    /** The athlete's place in [from] is now one in [to], or will be once there is one when [waitlisted]. */
    @Transactional
    fun activityChanged(
        athleteId: UUID,
        from: Activity,
        to: Activity,
        waitlisted: Boolean = false,
        actor: String? = null,
    ) = record(
        athleteId,
        AthleteEventType.ACTIVITY_CHANGED,
        details = mapOf("from" to nameOf(from), "to" to nameOf(to)) + placeIn(to, waitlisted),
        actor = actor,
    )

    /** Only the teams the athlete has through [activity] changed. */
    @Transactional
    fun activityTeamsChanged(athleteId: UUID, activity: Activity, from: List<String>, to: List<String>) = record(
        athleteId,
        AthleteEventType.ACTIVITY_CHANGED,
        details = mapOf(
            "activity" to nameOf(activity),
            "teamsFrom" to from.joinToString().ifEmpty { null },
            "teamsTo" to to.joinToString().ifEmpty { null },
        ) + placeIn(activity, waitlisted = false),
    )

    private fun nameOf(activity: Activity) = "${activity.sport} · ${activity.level}"

    private fun placeIn(activity: Activity, waitlisted: Boolean) =
        mapOf("season" to activity.season) + if (waitlisted) mapOf("waitlisted" to "true") else emptyMap()

    @Transactional(readOnly = true)
    fun historyOf(athleteId: UUID): List<AthleteEvent> =
        athleteEventRepository.findByAthleteIdOrderByCreatedAtDesc(athleteId)

    companion object {
        const val SYSTEM = "system"

        fun parent(email: String) = "parent:${email.trim().lowercase()}"

        fun currentActor(): String {
            val jwt = SecurityContextHolder.getContext().authentication?.principal as? Jwt ?: return SYSTEM
            return jwt.getClaimAsString("email")?.let { "admin:$it" } ?: "admin:${jwt.subject}"
        }
    }
}
