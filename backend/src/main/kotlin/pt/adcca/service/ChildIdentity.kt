package pt.adcca.service

import java.text.Normalizer
import java.time.LocalDate
import java.util.UUID

/**
 * Whether two sign-ups are for the same child: the same athlete record, or the same name (ignoring
 * case, accents and extra spaces) and birth date. Used to refuse a form sent twice.
 */
object ChildIdentity {

    /** One child as a form or a record names them. */
    data class Child(val athleteId: UUID?, val name: String, val birthDate: LocalDate)

    fun same(a: Child, b: Child): Boolean {
        if (a.athleteId != null && a.athleteId == b.athleteId) return true
        return a.birthDate == b.birthDate && normalize(a.name) == normalize(b.name)
    }

    fun normalize(name: String): String =
        Normalizer.normalize(name, Normalizer.Form.NFD)
            .replace(DIACRITICS, "")
            .lowercase()
            .trim()
            .replace(SPACES, " ")

    private val DIACRITICS = Regex("\\p{M}+")
    private val SPACES = Regex("\\s+")
}
