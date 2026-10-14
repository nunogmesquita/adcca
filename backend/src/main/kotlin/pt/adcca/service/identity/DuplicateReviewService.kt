package pt.adcca.service.identity

import java.time.Instant
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.DuplicateReviewResponse
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.DuplicateReviewStatus
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.DuplicateReviewRepository

/**
 * Read + resolution operations for the duplicate-review queue. Recording lives in
 * [DuplicateReviewRecorder]; this handles listing and the admin's resolve/dismiss transitions.
 *
 * - RESOLVED: the admin fixed the duplicate (e.g. reassigned + soft-deleted). Archiving or
 *   deleting either athlete resolves the pair automatically ([closeForAthlete]).
 * - DISMISSED: the admin confirmed the two athletes are genuinely distinct; the pair is
 *   permanently suppressed from future flagging (enforced by the recorder's DISMISSED check).
 */
@Service
class DuplicateReviewService(
    private val duplicateReviewRepository: DuplicateReviewRepository,
    private val athleteRepository: AthleteRepository,
) {

    /** Pending reviews whose two athletes are both still live (not archived or deleted). */
    @Transactional(readOnly = true)
    fun listPending(): List<DuplicateReviewResponse> {
        val reviews = duplicateReviewRepository.findByStatusOrderByCreatedAtDesc(DuplicateReviewStatus.PENDING)
        val ids = reviews.flatMap { listOf(it.newAthleteId, it.matchedAthleteId) }.distinct()
        val live = athleteRepository.findAllById(ids).filter { it.deletedAt == null }.associate { it.id!! to it.name }
        return reviews
            .filter { it.newAthleteId in live && it.matchedAthleteId in live }
            .map { it.toResponse(live) }
    }

    /**
     * Resolves every pending review involving [athleteId]. Called when the athlete is archived or
     * deleted, the usual end state of fixing a duplicate. Restoring does not reopen them; the
     * restore re-runs the duplicate check instead.
     */
    @Transactional
    fun closeForAthlete(athleteId: UUID) {
        duplicateReviewRepository.resolvePendingForAthlete(athleteId, Instant.now())
    }

    @Transactional
    fun resolve(id: UUID) = transition(id, DuplicateReviewStatus.RESOLVED)

    @Transactional
    fun dismiss(id: UUID) = transition(id, DuplicateReviewStatus.DISMISSED)

    private fun transition(id: UUID, status: DuplicateReviewStatus) {
        val review = duplicateReviewRepository.findById(id)
            .orElseThrow { NotFoundException(Messages.DUPLICATE_REVIEW_NOT_FOUND.format(id)) }
        review.status = status
        review.resolvedAt = Instant.now()
        duplicateReviewRepository.save(review)
    }

    private fun pt.adcca.model.DuplicateReview.toResponse(names: Map<UUID, String>) = DuplicateReviewResponse(
        id = id.toString(),
        newAthleteId = newAthleteId.toString(),
        newAthleteName = names.getValue(newAthleteId),
        matchedAthleteId = matchedAthleteId.toString(),
        matchedAthleteName = names.getValue(matchedAthleteId),
        matchType = matchType.name,
        createdAt = createdAt?.toString(),
    )
}
