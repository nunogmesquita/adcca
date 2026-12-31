package pt.adcca.service

import org.springframework.context.event.EventListener
import org.springframework.stereotype.Component
import pt.adcca.model.ArchivedReason
import pt.adcca.model.EnrollmentStatus
import pt.adcca.repository.EnrollmentRepository

/**
 * Finishes a swap to a full activity: when the waitlisted enrollment gets its place, the enrollment
 * the parent kept meanwhile is cancelled, as if removed then, and the parent is told by email.
 * Runs inside the promoting transaction, so both happen or neither does.
 */
@Component
class ReplacedEnrollmentListener(
    private val enrollmentRepository: EnrollmentRepository,
    private val cancellationService: EnrollmentCancellationService,
    private val archivingService: AthleteArchivingService,
    private val athleteEventService: AthleteEventService,
    private val emailService: EmailService,
) {

    @EventListener
    fun onActivated(event: EnrollmentsActivatedEvent) {
        event.enrollmentIds.forEach { newId ->
            val replaced = enrollmentRepository.findByReplacedByEnrollmentId(newId)
                .filter { it.status == EnrollmentStatus.ACTIVE || it.status == EnrollmentStatus.WAITLISTED }
            if (replaced.isEmpty()) return@forEach
            val new = enrollmentRepository.findById(newId).orElseThrow()
            replaced.forEach { old ->
                old.replacedByEnrollmentId = null
                cancellationService.cancel(old)
                // Whoever freed the place did not make this change.
                athleteEventService.activityChanged(
                    old.athlete.id!!,
                    from = old.activity,
                    to = new.activity,
                    actor = AthleteEventService.SYSTEM,
                )
                val parent = old.athlete.parent
                emailService.sendEnrollmentChanges(
                    parent,
                    old.athlete.name,
                    emptyList(),
                    listOf("${old.activity.sport} - ${old.activity.level}"),
                    old.activity.season,
                )
                archivingService.syncArchiveState(
                    old.athlete.id!!,
                    old.activity.season,
                    ArchivedReason.PARENT_REMOVED_ACTIVITIES,
                    actor = AthleteEventService.parent(parent.email),
                )
            }
        }
    }
}
