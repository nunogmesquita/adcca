package pt.adcca.service.identity

import org.springframework.stereotype.Component

/**
 * Classifies how strongly two athlete identities match. Pure logic, no DB.
 *
 * Tiers (see design decisions Q5/Q6):
 * - [MatchTier.CONFIDENT]: any strong government ID (CC/NISS/NIF/health number) matches exactly
 *   after normalization. Identity-grade — drives the parent redirect into the renewal flow.
 * - [MatchTier.NEAR_MISS]: no strong-ID confirmation, but first+last name and birthDate match.
 *   Suspicion-grade — allowed through, flagged for admin review.
 * - [MatchTier.NONE]: no meaningful overlap.
 */
@Component
class AthleteIdentityMatcher {

    fun classify(candidate: AthleteIdentity, existing: AthleteIdentity): MatchTier = when {
        strongIdMatch(candidate, existing) -> MatchTier.CONFIDENT
        nameDobMatch(candidate, existing) -> MatchTier.NEAR_MISS
        else -> MatchTier.NONE
    }

    /** Exact match on at least one non-null strong ID (compared field-by-field). */
    fun strongIdMatch(a: AthleteIdentity, b: AthleteIdentity): Boolean =
        bothMatch(a.cc, b.cc) ||
            bothMatch(a.niss, b.niss) ||
            bothMatch(a.nif, b.nif) ||
            bothMatch(a.healthNumber, b.healthNumber)

    /** First+last name key and birthDate both present and equal. */
    fun nameDobMatch(a: AthleteIdentity, b: AthleteIdentity): Boolean =
        bothMatch(a.nameKey, b.nameKey) && a.birthDate != null && a.birthDate == b.birthDate

    /** Equal only when both sides are non-null (null never matches null — absent data is not identity). */
    private fun <T> bothMatch(a: T?, b: T?): Boolean = a != null && a == b
}

enum class MatchTier {
    CONFIDENT, NEAR_MISS, NONE
}
