package pt.adcca.service.identity

import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.model.Athlete
import pt.adcca.model.DuplicateReview
import pt.adcca.model.DuplicateReviewStatus
import pt.adcca.repository.DuplicateReviewRepository

/**
 * Records near-miss duplicate flags when a new athlete is created during enrollment. Isolated from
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
     * Finds NEAR_MISS matches for the just-created [newAthlete] and records a PENDING review for
     * each, skipping pairs that were already dismissed (confirmed distinct) or already have a
     * pending review. CONFIDENT matches are ignored here — those are handled by the redirect at
     * form time and should not have created a new athlete in the first place.
     */
    @Transactional
    fun record(newAthlete: Athlete) {
        val matches = athleteMatchService.findMatches(
            cc = newAthlete.cc,
            niss = newAthlete.niss,
            nif = newAthlete.nif,
            healthNumber = newAthlete.healthNumber,
            name = newAthlete.name,
            birthDate = newAthlete.birthDate,
            excludeAthleteId = newAthlete.id,
        )

        matches.asSequence()
            .filter { it.tier == MatchTier.NEAR_MISS }
            .mapNotNull { it.athlete.id }
            .distinct()
            .forEach { matchedId -> recordPair(newAthlete.id!!, matchedId) }
    }

    private fun recordPair(newAthleteId: UUID, matchedAthleteId: UUID) {
        val pairKey = DuplicateReview.pairKeyOf(newAthleteId, matchedAthleteId)

        // Confirmed-distinct pair: never flag again.
        if (duplicateReviewRepository.existsByPairKeyAndStatus(pairKey, DuplicateReviewStatus.DISMISSED)) {
            return
        }
        // Already flagged and awaiting review: don't pile on.
        if (duplicateReviewRepository.existsByPairKeyAndStatus(pairKey, DuplicateReviewStatus.PENDING)) {
            return
        }

        duplicateReviewRepository.save(
            DuplicateReview(
                newAthleteId = newAthleteId,
                matchedAthleteId = matchedAthleteId,
                pairKey = pairKey,
            ),
        )
    }
}
