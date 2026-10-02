package pt.adcca.service.identity

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test

class IdentityNormalizerTest {

    // --- normalizeId ---

    @Test
    fun `normalizeId strips spaces and uppercases`() {
        assertEquals("123456789ZZ0", IdentityNormalizer.normalizeId("12345678 9zz0"))
    }

    @Test
    fun `normalizeId strips punctuation`() {
        assertEquals("123456789", IdentityNormalizer.normalizeId("123.456.789"))
    }

    @Test
    fun `normalizeId returns null for blank`() {
        assertNull(IdentityNormalizer.normalizeId("   "))
    }

    @Test
    fun `normalizeId returns null for null`() {
        assertNull(IdentityNormalizer.normalizeId(null))
    }

    @Test
    fun `normalizeId returns null when only punctuation`() {
        assertNull(IdentityNormalizer.normalizeId("--- ."))
    }

    // --- normalizeName ---

    @Test
    fun `normalizeName strips diacritics and lowercases`() {
        assertEquals("jose silva", IdentityNormalizer.normalizeName("José Silva"))
    }

    @Test
    fun `normalizeName collapses whitespace`() {
        assertEquals("joao pedro silva", IdentityNormalizer.normalizeName("  João   Pedro  Silva  "))
    }

    @Test
    fun `normalizeName handles multiple diacritics`() {
        assertEquals("joao goncalves", IdentityNormalizer.normalizeName("João Gonçalves"))
    }

    @Test
    fun `normalizeName returns null for blank`() {
        assertNull(IdentityNormalizer.normalizeName("  "))
    }

    // --- nameKey ---

    @Test
    fun `nameKey uses first and last token`() {
        assertEquals("joao::silva", IdentityNormalizer.nameKey("João Silva"))
    }

    @Test
    fun `nameKey survives middle names`() {
        assertEquals(
            IdentityNormalizer.nameKey("João Silva"),
            IdentityNormalizer.nameKey("João Pedro Miguel Silva"),
        )
    }

    @Test
    fun `nameKey diacritic-insensitive`() {
        assertEquals(
            IdentityNormalizer.nameKey("José António"),
            IdentityNormalizer.nameKey("jose antonio"),
        )
    }

    @Test
    fun `nameKey single token uses same token both sides`() {
        assertEquals("madonna::madonna", IdentityNormalizer.nameKey("Madonna"))
    }

    @Test
    fun `nameKey null for blank`() {
        assertNull(IdentityNormalizer.nameKey("   "))
    }
}
