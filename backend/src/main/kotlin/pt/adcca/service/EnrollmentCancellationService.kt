package pt.adcca.service

import java.time.Instant
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentStatus
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.TeamAthleteRepository

/**
 * Cancels an enrollment and runs the side effects that must accompany it: freeing a confirmed spot
 * and promoting the waitlist.
 *
 * Extracted from [AdminEnrollmentService] so the admin cancel flow and the public add/remove flow
 * ([EnrollmentService]) share exactly one cancellation path.
 */
@Service
class EnrollmentCancellationService(
    private val enrollmentRepository: EnrollmentRepository,
    private val waitlistPromotionService: WaitlistPromotionService,
    private val teamAthleteRepository: TeamAthleteRepository,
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
        enrollment.cancelledAt = Instant.now()
        enrollmentRepository.save(enrollment)

        // An activity kept until this one had a place now simply stays.
        enrollmentRepository.findByReplacedByEnrollmentId(enrollment.id!!).forEach { it.replacedByEnrollmentId = null }

        // A freed confirmed spot may allow the next waitlisted athlete(s) to be promoted.
        if (freedConfirmedSpot) {
            leaveTeamsOfSport(enrollment)
            waitlistPromotionService.promoteForActivity(activityId)
        }
    }

    /**
     * Takes the athlete off the season's teams of that sport once they are no longer enrolled in it.
     * A team takes any athlete with an ACTIVE enrollment in its sport (playing up is allowed), so
     * another live enrollment in the same sport keeps the seats.
     */
    private fun leaveTeamsOfSport(enrollment: Enrollment) {
        val athleteId = enrollment.athlete.id!!
        val activity = enrollment.activity
        val stillEnrolled = enrollmentRepository
            .findActiveAthleteIdsBySeasonAndSport(listOf(athleteId), activity.season, activity.sport)
            .isNotEmpty()
        if (stillEnrolled) return
        val seats = teamAthleteRepository.findByAthleteIdAndSeason(athleteId, activity.season)
            .filter { it.team.activity.sport == activity.sport }
        seats.forEach { it.team.teamAthletes.remove(it) }
        teamAthleteRepository.deleteAll(seats)
    }
}
