package pt.adcca.service

import pt.adcca.service.identity.IdentityNormalizer

/**
 * Searches by name the way people type them: every word of the query must start a different word
 * of the text, in any order and with or without accents, so "nuno mesq" finds
 * "Nuno Henrique Mesquita". "@" and "." split an email into words. Same rule as the frontend's
 * utils/nameSearch.
 */
object NameSearch {
    private val SEPARATORS = Regex("[^\\p{L}\\p{N}]+")

    /** The words of a query or a text, lower-case and without accents; empty for a blank one. */
    fun words(text: String?): List<String> =
        IdentityNormalizer.normalizeName(text)?.split(SEPARATORS)?.filter { it.isNotBlank() }.orEmpty()

    /** Whether one of [texts] holds every word of [query]. */
    fun matches(query: List<String>, vararg texts: String?): Boolean =
        query.isNotEmpty() && texts.any { fits(query, words(it)) }

    private fun fits(query: List<String>, text: List<String>): Boolean {
        val used = BooleanArray(text.size)
        fun place(i: Int): Boolean {
            if (i == query.size) return true
            for (j in text.indices) {
                if (used[j] || !text[j].startsWith(query[i])) continue
                used[j] = true
                if (place(i + 1)) return true
                used[j] = false
            }
            return false
        }
        return place(0)
    }
}
