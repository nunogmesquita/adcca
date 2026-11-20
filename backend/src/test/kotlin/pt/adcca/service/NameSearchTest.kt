package pt.adcca.service

import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

class NameSearchTest {
    @Test
    fun `matches first and last name with middle names left out, in any order`() {
        assertTrue(NameSearch.matches(NameSearch.words("Nuno Mesquita"), "Nuno Henrique Mesquita"))
        assertTrue(NameSearch.matches(NameSearch.words("mesquita nuno"), "Nuno Henrique Mesquita"))
    }

    @Test
    fun `ignores accents and case`() {
        assertTrue(NameSearch.matches(NameSearch.words("joao"), "João Silva"))
        assertTrue(NameSearch.matches(NameSearch.words("JOÃO"), "joao silva"))
    }

    @Test
    fun `needs every word, and nothing matches a blank query`() {
        assertFalse(NameSearch.matches(NameSearch.words("Nuno Costa"), "Nuno Henrique Mesquita"))
        assertFalse(NameSearch.matches(NameSearch.words("   "), "Nuno"))
    }

    @Test
    fun `any of several fields can hold the words`() {
        assertTrue(NameSearch.matches(NameSearch.words("ana@"), "Rita Costa", "ana@example.com"))
    }
}
