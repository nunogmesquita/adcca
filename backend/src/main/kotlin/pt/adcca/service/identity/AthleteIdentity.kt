package pt.adcca.service.identity

import java.time.LocalDate

/**
 * Immutable, pre-normalized view of the identity-bearing fields of an athlete. Built once via
 * [from] and compared by [AthleteIdentityMatcher]. Keeps normalization out of the matcher so the
 * matcher only expresses comparison rules (SRP).
 *
 * Strong IDs are government-issued and identity-grade. [nameKey] + [birthDate] are
 * suspicion-grade (a shared first/last name and birthday is possible but unlikely).
 */
data class AthleteIdentity(
    val cc: String?,
    val niss: String?,
    val nif: String?,
    val healthNumber: String?,
    val nameKey: String?,
    val birthDate: LocalDate?,
) {
    /** True when any strong government ID is present. */
    fun hasStrongId(): Boolean = cc != null || niss != null || nif != null || healthNumber != null

    /** True when the name+birthDate signal is complete enough to compare. */
    fun hasNameDob(): Boolean = nameKey != null && birthDate != null

    companion object {
        fun from(
            cc: String?,
            niss: String?,
            nif: String?,
            healthNumber: String?,
            name: String?,
            birthDate: LocalDate?,
        ): AthleteIdentity = AthleteIdentity(
            cc = IdentityNormalizer.normalizeId(cc),
            niss = IdentityNormalizer.normalizeId(niss),
            nif = IdentityNormalizer.normalizeId(nif),
            healthNumber = IdentityNormalizer.normalizeId(healthNumber),
            nameKey = IdentityNormalizer.nameKey(name),
            birthDate = birthDate,
        )
    }
}
