package pt.adcca.service

import org.slf4j.LoggerFactory
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.config.GoogleCalendarProperties
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentStatus
import pt.adcca.repository.AssociationSettingsRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.SeasonRepository
import java.util.UUID

/**
 * Cancels an enrollment and runs the side effects that must accompany it: freeing a confirmed spot
 * and promoting the waitlist, plus revoking calendar access when configured.
 *
 * Extracted from [AdminEnrollmentService] so the admin cancel flow and the public add/remove flow
 * ([EnrollmentService]) share exactly one cancellation path.
 */
@Service
class EnrollmentCancellationService(
    private val enrollmentRepository: EnrollmentRepository,
    private val settingsRepository: AssociationSettingsRepository,
    private val waitlistPromotionService: WaitlistPromotionService,
    private val teamService: TeamService,
    private val googleCalendarService: GoogleCalendarService,
    private val googleCalendarProperties: GoogleCalendarProperties,
    private val seasonRepository: SeasonRepository,
) {

    /** Cancels the enrollment with the given id. Throws if it does not exist or is already cancelled. */
    @Transactional
    fun cancelById(enrollmentId: UUID) {
        val enrollment = enrollmentRepository.findById(enrollmentId)
            .orElseThrow { NotFoundException(Messages.ENROLLMENT_NOT_FOUND.format(enrollmentId)) }

        if (enrollment.status == EnrollmentStatus.CANCELLED) {
            throw BadRequestException(Messages.ENROLLMENT_ALREADY_CANCELLED)
        }
        cancel(enrollment)
    }

    /** Cancels an already-loaded enrollment (no-op if already cancelled) and runs side effects. */
    @Transactional
    fun cancel(enrollment: Enrollment) {
        if (enrollment.status == EnrollmentStatus.CANCELLED) return

        // Cancelling a confirmed enrollment frees a spot; cancelling a waitlisted one does not.
        val freedConfirmedSpot = enrollment.status == EnrollmentStatus.ACTIVE
        val activityId = enrollment.activity.id!!

        enrollment.status = EnrollmentStatus.CANCELLED
        enrollmentRepository.save(enrollment)

        // Revoke calendar access if configured
        val settings = settingsRepository.findById(1L).orElse(null)
        if (settings?.revokeCalendarOnCancel == true) {
            revokeCalendarsForEnrollment(enrollment)
        }

        // A freed confirmed spot may allow the next waitlisted athlete(s) to be promoted.
        if (freedConfirmedSpot) {
            waitlistPromotionService.promoteForActivity(activityId)
        }
    }

    @Suppress("TooGenericExceptionCaught")
    private fun revokeCalendarsForEnrollment(enrollment: Enrollment) {
        try {
            val parentEmail = enrollment.submission.parent.email
            val activity = enrollment.activity

            // Revoke team calendar for calendar sports
            if (activity.sport in googleCalendarProperties.calendarSports) {
                val team = teamService.getOrCreateDefaultTeam(activity.id!!)
                team.googleCalendarId?.let { calId ->
                    googleCalendarService.revokeAccess(calId, parentEmail)
                }
            }

            // Revoke the season calendar only if the parent has no other active enrollment in the
            // SAME season — a different-season enrollment must not keep this season's calendar.
            val parentId = enrollment.submission.parent.id!!
            val otherActiveInSeason = enrollmentRepository.countOtherActiveForParentInSeason(
                parentId = parentId,
                season = activity.season,
                excludeEnrollmentId = enrollment.id!!,
            )

            if (otherActiveInSeason == 0L) {
                val season = seasonRepository.findByName(activity.season).orElse(null)
                season?.googleCalendarId?.let { calId ->
                    googleCalendarService.revokeAccess(calId, parentEmail)
                }
            }
        } catch (e: Exception) {
            // Fire-and-forget: never fail cancellation due to calendar revocation
            LoggerFactory.getLogger(EnrollmentCancellationService::class.java)
                .error("Failed to revoke calendars on enrollment cancellation: {}", e.message)
        }
    }
}
