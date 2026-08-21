package pt.adcca.model.enums

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test

class SchoolYearTest {

    @Test
    fun `next returns LARANJAS after VERDES`() {
        assertEquals("LARANJAS", SchoolYear.next("VERDES"))
    }

    @Test
    fun `next returns ANO_1 after VERMELHOS`() {
        assertEquals("ANO_1", SchoolYear.next("VERMELHOS"))
    }

    @Test
    fun `next returns ANO_5 after ANO_4`() {
        assertEquals("ANO_5", SchoolYear.next("ANO_4"))
    }

    @Test
    fun `next returns ANO_FAC_1 after ANO_12`() {
        assertEquals("ANO_FAC_1", SchoolYear.next("ANO_12"))
    }

    @Test
    fun `next returns null for last year ANO_FAC_1`() {
        assertNull(SchoolYear.next("ANO_FAC_1"))
    }

    @Test
    fun `next returns null for null input`() {
        assertNull(SchoolYear.next(null))
    }

    @Test
    fun `next returns null for blank input`() {
        assertNull(SchoolYear.next(""))
    }

    @Test
    fun `next returns null for unknown value`() {
        assertNull(SchoolYear.next("INVALID"))
    }

    @Test
    fun `full progression from VERDES to ANO_FAC_1`() {
        val expected = SchoolYear.entries.map { it.name }
        var current: String? = expected.first()
        val result = mutableListOf(current!!)
        while (true) {
            current = SchoolYear.next(current)
            if (current == null) break
            result.add(current)
        }
        assertEquals(expected, result)
    }
}
