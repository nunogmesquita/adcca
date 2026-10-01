package pt.adcca.service.identity

import java.time.LocalDate
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

class AthleteIdentityMatcherTest {

    private val matcher = AthleteIdentityMatcher()

    private fun identity(
        cc: String? = null,
        niss: String? = null,
        nif: String? = null,
        healthNumber: String? = null,
        name: String? = null,
        birthDate: LocalDate? = null,
    ) = AthleteIdentity.from(cc, niss, nif, healthNumber, name, birthDate)

    private val dob = LocalDate.of(2015, 3, 10)

    // --- CONFIDENT: strong ID ---

    @Test
    fun `confident when CC matches despite spacing`() {
        val a = identity(cc = "12345678 9zz0")
        val b = identity(cc = "123456789ZZ0")
        assertEquals(MatchTier.CONFIDENT, matcher.classify(a, b))
    }

    @Test
    fun `confident when NIF matches`() {
        val a = identity(nif = "123456789")
        val b = identity(nif = "123456789")
        assertEquals(MatchTier.CONFIDENT, matcher.classify(a, b))
    }

    @Test
    fun `confident when NISS matches`() {
        val a = identity(niss = "12345678901")
        val b = identity(niss = "12345678901")
        assertEquals(MatchTier.CONFIDENT, matcher.classify(a, b))
    }

    @Test
    fun `confident when health number matches`() {
        val a = identity(healthNumber = "987654321")
        val b = identity(healthNumber = "987654321")
        assertEquals(MatchTier.CONFIDENT, matcher.classify(a, b))
    }

    @Test
    fun `confident when strong id matches even if name differs`() {
        val a = identity(cc = "123456789ZZ0", name = "João Silva", birthDate = dob)
        val b = identity(cc = "123456789ZZ0", name = "Different Name", birthDate = LocalDate.of(2000, 1, 1))
        assertEquals(MatchTier.CONFIDENT, matcher.classify(a, b))
    }

    // --- NEAR_MISS: name + dob ---

    @Test
    fun `near miss when name and dob match but no ids`() {
        val a = identity(name = "João Silva", birthDate = dob)
        val b = identity(name = "joao silva", birthDate = dob)
        assertEquals(MatchTier.NEAR_MISS, matcher.classify(a, b))
    }

    @Test
    fun `near miss survives middle name difference`() {
        val a = identity(name = "João Silva", birthDate = dob)
        val b = identity(name = "João Pedro Silva", birthDate = dob)
        assertEquals(MatchTier.NEAR_MISS, matcher.classify(a, b))
    }

    @Test
    fun `no match when same name but different dob (twins)`() {
        val a = identity(name = "João Silva", birthDate = dob)
        val b = identity(name = "João Silva", birthDate = LocalDate.of(2016, 3, 10))
        assertEquals(MatchTier.NONE, matcher.classify(a, b))
    }

    // --- NONE ---

    @Test
    fun `none when nothing overlaps`() {
        val a = identity(name = "João Silva", birthDate = dob)
        val b = identity(name = "Maria Costa", birthDate = LocalDate.of(2010, 1, 1))
        assertEquals(MatchTier.NONE, matcher.classify(a, b))
    }

    @Test
    fun `none when both sides have no ids and no name`() {
        assertEquals(MatchTier.NONE, matcher.classify(identity(), identity()))
    }

    @Test
    fun `null ids never match each other`() {
        val a = identity(cc = null, name = "João Silva", birthDate = dob)
        val b = identity(cc = null, name = "Maria Costa", birthDate = LocalDate.of(2010, 1, 1))
        assertFalse(matcher.strongIdMatch(a, b))
    }

    @Test
    fun `name dob match requires both present`() {
        val a = identity(name = "João Silva", birthDate = null)
        val b = identity(name = "João Silva", birthDate = dob)
        assertFalse(matcher.nameDobMatch(a, b))
    }

    // --- identity helpers ---

    @Test
    fun `hasStrongId true when any id present`() {
        assertTrue(identity(nif = "123456789").hasStrongId())
        assertFalse(identity(name = "João Silva", birthDate = dob).hasStrongId())
    }

    @Test
    fun `hasNameDob requires both name and dob`() {
        assertTrue(identity(name = "João Silva", birthDate = dob).hasNameDob())
        assertFalse(identity(name = "João Silva").hasNameDob())
        assertFalse(identity(birthDate = dob).hasNameDob())
    }
}
