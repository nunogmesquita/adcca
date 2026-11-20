package pt.adcca.service

import pt.adcca.service.identity.IdentityNormalizer

/**
 * Searches by name the way people type them: every word of the query must appear in the text, in
 * any order and with or without accents, so "nuno mesquita" finds "Nuno Henrique Mesquita".
 */
object NameSearch {
    /** The words of a query, lower-case and without accents; empty for a blank query. */
    fun words(query: String): List<String> =
        IdentityNormalizer.normalizeName(query)?.split(' ')?.filter { it.isNotBlank() }.orEmpty()

    /** Whether one of [texts] holds every word of [words]. */
    fun matches(words: List<String>, vararg texts: String?): Boolean =
        words.isNotEmpty() && texts.any { text ->
            val folded = IdentityNormalizer.normalizeName(text) ?: return@any false
            words.all { folded.contains(it) }
        }
}
