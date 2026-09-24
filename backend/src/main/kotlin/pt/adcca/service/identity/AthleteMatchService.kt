package pt.adcca.service.identity

import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.repository.AthleteRepository
import java.time.LocalDate
import java.util.UUID

/**
 * Finds existing athletes that match an incoming identity, for enrollment duplicate detection.
 *
 * Splits cleanly: the repository fetches a small candidate pool via indexed lookups, then
 * [AthleteIdentityMatcher] classifies each candidate. Normalization is centralized in
 * [AthleteIdentity]/[IdentityNormalizer], so the same rules apply here and at index-build time.
 */
@Service
class AthleteMatchService(
    private val athleteRepository: AthleteRepository,
    private val matcher: AthleteIdentityMatcher,
) {

    /**
     * Returns all matching athletes (CONFIDENT and NEAR_MISS), strongest first. Archived athletes
     * are included (returning families). [excludeAthleteId] drops a self-match, e.g. when
     * re-checking during a renewal edit.
     */
    @Transactional(readOnly = true)
    fun findMatches(
        cc: String?,
        niss: String?,
        nif: String?,
        healthNumber: String?,
        name: String?,
        birthDate: LocalDate?,
        excludeAthleteId: UUID? = null,
    ): List<AthleteMatch> {
        val incoming = AthleteIdentity.from(cc, niss, nif, healthNumber, name, birthDate)
        if (!incoming.hasStrongId() && !incoming.hasNameDob()) return emptyList()

        val candidates = athleteRepository.findIdentityMatchCandidates(
            cc = incoming.cc,
            niss = incoming.niss,
            nif = incoming.nif,
            healthNumber = incoming.healthNumber,
            normalizedName = IdentityNormalizer.normalizeName(name),
            birthDate = birthDate,
        )

        return candidates.asSequence()
            .filter { it.id != excludeAthleteId }
            .map { AthleteMatch(it, matcher.classify(incoming, it.toIdentity())) }
            .filter { it.tier != MatchTier.NONE }
            .sortedBy { it.tier.ordinal } // CONFIDENT (0) before NEAR_MISS (1)
            .toList()
    }

    /** Best (strongest) match, or null when none. */
    @Transactional(readOnly = true)
    fun findBestMatch(
        cc: String?,
        niss: String?,
        nif: String?,
        healthNumber: String?,
        name: String?,
        birthDate: LocalDate?,
        excludeAthleteId: UUID? = null,
    ): AthleteMatch? =
        findMatches(cc, niss, nif, healthNumber, name, birthDate, excludeAthleteId).firstOrNull()
}
