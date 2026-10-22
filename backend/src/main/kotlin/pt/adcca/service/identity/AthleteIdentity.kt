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
    val nif: String?,
    val nameKey: String?,
    val birthDate: LocalDate?,
) {
    /** True when any strong government ID is present. */
    fun hasStrongId(): Boolean = cc != null || nif != null

    /** True when the name+birthDate signal is complete enough to compare. */
    fun hasNameDob(): Boolean = nameKey != null && birthDate != null

    companion object {
        fun from(
            cc: String?,
            nif: String?,
            name: String?,
            birthDate: LocalDate?,
        ): AthleteIdentity = AthleteIdentity(
            cc = IdentityNormalizer.normalizeId(cc),
            nif = IdentityNormalizer.normalizeId(nif),
            nameKey = IdentityNormalizer.nameKey(name),
            birthDate = birthDate,
        )
    }
}
