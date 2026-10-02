package pt.adcca.service.identity

import java.text.Normalizer

/**
 * Pure string normalization for athlete identity matching. No DB, no state.
 *
 * Two normalization families:
 * - [normalizeId]: government IDs (CC/NISS/NIF/health number) — strip everything but
 *   alphanumerics and uppercase, so "12345678 9ZZ0" and "123456789zz0" compare equal.
 * - [normalizeName] / [nameTokens]: diacritic-stripped, lowercased, whitespace-collapsed,
 *   so "José  Silva" and "jose silva" compare equal, and first+last tokens survive middle names.
 */
object IdentityNormalizer {

    private val NON_ALNUM = Regex("[^A-Za-z0-9]")
    private val WHITESPACE = Regex("\\s+")
    private val DIACRITICS = Regex("\\p{M}+")

    /** Strip non-alphanumerics, uppercase. Returns null when blank/empty after stripping. */
    fun normalizeId(raw: String?): String? {
        if (raw == null) return null
        val stripped = NON_ALNUM.replace(raw, "").uppercase()
        return stripped.ifBlank { null }
    }

    /** Lowercase, strip diacritics, collapse whitespace, trim. Returns null when blank. */
    fun normalizeName(raw: String?): String? {
        if (raw == null) return null
        val decomposed = Normalizer.normalize(raw, Normalizer.Form.NFD)
        val noDiacritics = DIACRITICS.replace(decomposed, "")
        val collapsed = WHITESPACE.replace(noDiacritics.trim(), " ").lowercase()
        return collapsed.ifBlank { null }
    }

    /**
     * First and last token of the normalized name, as a stable "first::last" key. Survives
     * middle-name differences ("joao silva" and "joao pedro silva" share "joao::silva").
     * Single-token names use that token for both. Null when name blank.
     */
    fun nameKey(raw: String?): String? {
        val normalized = normalizeName(raw) ?: return null
        val tokens = normalized.split(" ").filter { it.isNotBlank() }
        if (tokens.isEmpty()) return null
        val first = tokens.first()
        val last = tokens.last()
        return "$first::$last"
    }
}
