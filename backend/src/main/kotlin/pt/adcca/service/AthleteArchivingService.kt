package pt.adcca.service

import java.time.Instant
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.model.ArchivedReason
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.service.identity.DuplicateCheck
import pt.adcca.service.identity.DuplicateReviewService

/**
 * Soft-delete lifecycle for athletes, mirroring the parent soft-delete pattern. An athlete is
 * "archived" ([pt.adcca.model.Athlete.deletedAt] set) when they have no ACTIVE or WAITLISTED
 * enrollment left in the active season, and "restored" (deletedAt cleared) as soon as they gain
 * one again.
 *
 * Kept separate from the enrollment services so both the public flow ([EnrollmentService]) and the
 * admin flow ([AdminEnrollmentService]) can drive the same archive/restore decision.
 */
@Service
class AthleteArchivingService(
    private val athleteRepository: AthleteRepository,
    private val enrollmentRepository: EnrollmentRepository,
    private val duplicateCheck: DuplicateCheck,
    private val duplicateReviewService: DuplicateReviewService,
) {

    /** True when the athlete has at least one ACTIVE or WAITLISTED enrollment in [season]. */
    @Transactional(readOnly = true)
    fun hasLiveEnrollment(athleteId: UUID, season: String): Boolean =
        enrollmentRepository.findActiveOrWaitlistedByAthleteIdAndSeason(athleteId, season).isNotEmpty()

    /**
     * Archives the athlete (sets deletedAt) if not already archived, closing its duplicate reviews.
     * [reason] records why when it was not an admin's doing.
     */
    @Transactional
    fun archive(athleteId: UUID, reason: ArchivedReason? = null) {
        val athlete = athleteRepository.findById(athleteId).orElse(null) ?: return
        if (athlete.deletedAt == null) {
            athlete.deletedAt = Instant.now()
            athlete.archivedReason = reason
            athleteRepository.save(athlete)
            duplicateReviewService.closeForAthlete(athleteId)
        }
    }

    /**
     * Restores the athlete (clears deletedAt) if currently archived. Re-runs the duplicate check:
     * reviews are closed when an athlete is archived, so a returning duplicate must surface again.
     */
    @Transactional
    fun restore(athleteId: UUID) {
        val athlete = athleteRepository.findById(athleteId).orElse(null) ?: return
        if (athlete.deletedAt != null) {
            athlete.deletedAt = null
            athlete.archivedReason = null
            athleteRepository.save(athlete)
            duplicateCheck.afterCommit(athleteId)
        }
    }

    /**
     * Reconciles archive state against the athlete's current enrollments in [season]: archives when
     * no live enrollment remains, restores when at least one does. Call once after a batch of
     * add/remove operations. [archiveReason] is recorded if this archives the athlete.
     */
    @Transactional
    fun syncArchiveState(athleteId: UUID, season: String, archiveReason: ArchivedReason? = null) {
        if (hasLiveEnrollment(athleteId, season)) {
            restore(athleteId)
        } else {
            archive(athleteId, archiveReason)
        }
    }
}
