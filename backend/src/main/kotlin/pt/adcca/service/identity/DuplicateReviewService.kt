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
 * - RESOLVED: the admin fixed the duplicate (e.g. reassigned + soft-deleted).
 * - DISMISSED: the admin confirmed the two athletes are genuinely distinct; the pair is
 *   permanently suppressed from future flagging (enforced by the recorder's DISMISSED check).
 */
@Service
class DuplicateReviewService(
    private val duplicateReviewRepository: DuplicateReviewRepository,
    private val athleteRepository: AthleteRepository,
) {

    @Transactional(readOnly = true)
    fun listPending(): List<DuplicateReviewResponse> {
        val reviews = duplicateReviewRepository.findByStatusOrderByCreatedAtDesc(DuplicateReviewStatus.PENDING)
        val names = athleteNames(reviews)
        return reviews.map { it.toResponse(names) }
    }

    @Transactional(readOnly = true)
    fun pendingCount(): Long = duplicateReviewRepository.countByStatus(DuplicateReviewStatus.PENDING)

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

    private fun athleteNames(reviews: List<pt.adcca.model.DuplicateReview>): Map<UUID, String> {
        val ids = reviews.flatMap { listOf(it.newAthleteId, it.matchedAthleteId) }.distinct()
        return athleteRepository.findAllById(ids).associate { it.id!! to it.name }
    }

    private fun pt.adcca.model.DuplicateReview.toResponse(names: Map<UUID, String>) = DuplicateReviewResponse(
        id = id.toString(),
        newAthleteId = newAthleteId.toString(),
        newAthleteName = names[newAthleteId] ?: UNKNOWN_ATHLETE,
        matchedAthleteId = matchedAthleteId.toString(),
        matchedAthleteName = names[matchedAthleteId] ?: UNKNOWN_ATHLETE,
        createdAt = createdAt?.toString(),
    )

    private companion object {
        const val UNKNOWN_ATHLETE = "—"
    }
}
