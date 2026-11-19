package pt.adcca.service.identity

import java.time.Instant
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.model.Athlete
import pt.adcca.model.DuplicateMatchType
import pt.adcca.model.DuplicateReview
import pt.adcca.model.DuplicateReviewStatus
import pt.adcca.repository.DuplicateReviewRepository

/**
 * Records duplicate flags when a new athlete is created during enrollment. Isolated from
 * [pt.adcca.service.EnrollmentService] so the enrollment path just calls [record] once, and the
 * matching/suppression rules live here.
 *
 * Non-blocking by contract: callers should treat failures as best-effort (the enrollment itself
 * must not fail because a review could not be written).
 */
@Service
class DuplicateReviewRecorder(
    private val athleteMatchService: AthleteMatchService,
    private val duplicateReviewRepository: DuplicateReviewRepository,
) {

    /**
     * Finds CONFIDENT and NEAR_MISS matches for the just-created [newAthlete] and records a PENDING
     * review for each, skipping pairs that were already dismissed (confirmed distinct). A pending
     * NEAR_MISS review is upgraded when the pair now matches on a strong ID. CONFIDENT matches are
     * recorded too: the form-time redirect can be ignored by the parent, and admin-created athletes
     * never see it.
     */
    @Transactional
    fun record(newAthlete: Athlete) {
        val matches = athleteMatchService.findMatches(
            cc = newAthlete.cc,
            nif = newAthlete.nif,
            name = newAthlete.name,
            birthDate = newAthlete.birthDate,
            excludeAthleteId = newAthlete.id,
        )

        // findMatches is sorted strongest first, so distinctBy keeps each athlete's strongest tier.
        val strongest = matches.asSequence()
            .filter { it.athlete.id != null }
            .distinctBy { it.athlete.id }
            .toList()
        strongest.forEach { recordPair(newAthlete.id!!, it.athlete.id!!, it.tier.toMatchType()) }
        settleStalePairs(newAthlete.id!!, strongest.associate { it.athlete.id!! to it.tier.toMatchType() })
    }

    /**
     * An athlete's data was fixed (a mistyped CC or NIF, say): a pending review whose pair no longer
     * matches has nothing left to review, so it is resolved; one that still matches, but more
     * weakly, drops to the weaker type.
     */
    private fun settleStalePairs(athleteId: UUID, currentMatches: Map<UUID, DuplicateMatchType>) {
        for (review in duplicateReviewRepository.findPendingForAthlete(athleteId)) {
            val other = if (review.newAthleteId == athleteId) review.matchedAthleteId else review.newAthleteId
            val current = currentMatches[other]
            if (current == null) {
                review.status = DuplicateReviewStatus.RESOLVED
                review.resolvedAt = Instant.now()
                duplicateReviewRepository.save(review)
            } else if (current != review.matchType) {
                review.matchType = current
                duplicateReviewRepository.save(review)
            }
        }
    }

    private fun recordPair(newAthleteId: UUID, matchedAthleteId: UUID, matchType: DuplicateMatchType) {
        val pairKey = DuplicateReview.pairKeyOf(newAthleteId, matchedAthleteId)

        // Confirmed-distinct pair: never flag again.
        if (duplicateReviewRepository.existsByPairKeyAndStatus(pairKey, DuplicateReviewStatus.DISMISSED)) {
            return
        }
        // Already flagged and awaiting review: don't pile on, but surface a stronger match.
        val pending = duplicateReviewRepository.findByPairKeyAndStatus(pairKey, DuplicateReviewStatus.PENDING)
        if (pending != null) {
            if (matchType == DuplicateMatchType.CONFIDENT && pending.matchType != DuplicateMatchType.CONFIDENT) {
                pending.matchType = DuplicateMatchType.CONFIDENT
                duplicateReviewRepository.save(pending)
            }
            return
        }

        duplicateReviewRepository.save(
            DuplicateReview(
                newAthleteId = newAthleteId,
                matchedAthleteId = matchedAthleteId,
                pairKey = pairKey,
                matchType = matchType,
            ),
        )
    }

    private fun MatchTier.toMatchType(): DuplicateMatchType = when (this) {
        MatchTier.CONFIDENT -> DuplicateMatchType.CONFIDENT
        MatchTier.NEAR_MISS, MatchTier.NONE -> DuplicateMatchType.NEAR_MISS
    }
}
