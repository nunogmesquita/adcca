package pt.adcca.controller.dto.validation

import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

class PtNifTest {

    @Test
    fun `accepts NIFs whose check digit is right`() {
        assertTrue(PtNifs.isValid("123456789"))
        assertTrue(PtNifs.isValid("509848206"))
    }

    @Test
    fun `refuses a wrong check digit or format`() {
        assertFalse(PtNifs.isValid("123456780"))
        assertFalse(PtNifs.isValid("012345678"))
        assertFalse(PtNifs.isValid("12345678"))
    }

    @Test
    fun `blank is left to the required check`() {
        assertTrue(PtNifValidator().isValid("", null))
        assertTrue(PtNifValidator().isValid(null, null))
    }
}
