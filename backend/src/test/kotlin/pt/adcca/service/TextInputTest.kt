package pt.adcca.service

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import pt.adcca.error.BadRequestException

class TextInputTest {

    @Test
    fun `Should trim a text and turn a blank one into null`() {
        assertEquals("Rua Nova", "  Rua Nova\n".trimToNull())
        assertNull(" \t\n".trimToNull())
        assertNull("".trimToNull())
        assertNull(null.trimToNull())
    }

    @Test
    fun `Should measure a text after trimming it`() {
        assertEquals("abc", limitedText(" abc ", 3, "longo"))
        assertNull(limitedText("     ", 3, "longo"))

        val refused = assertThrows<BadRequestException> { limitedText("abcd", 3, "longo") }
        assertEquals("longo", refused.message)
    }
}
