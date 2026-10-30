package pt.adcca.service

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import pt.adcca.error.BadRequestException

class PtIbanTest {

    private val valid = "PT50000201231234567890154"

    @Test
    fun `a valid IBAN passes with spaces and lower case`() {
        assertTrue(PtIban.isValid(valid))
        assertTrue(PtIban.isValid("pt50 0002 0123 1234 5678 9015 4"))
        assertEquals(PtIban.normalize("pt50 0002 0123 1234 5678 9015 4"), valid)
    }

    @Test
    fun `a wrong check digit, country or length is rejected`() {
        assertFalse(PtIban.isValid("PT50000201231234567890155"))
        assertFalse(PtIban.isValid("ES9121000418450200051332"))
        assertFalse(PtIban.isValid("PT5000020123123456789015"))
        assertFalse(PtIban.isValid("PT51000201231234567890154"))
    }

    @Test
    fun `parsing blank gives none and a bad IBAN is a bad request`() {
        assertNull(parseIban(" "))
        assertNull(parseIban(null))
        assertEquals(valid, parseIban("PT50 0002 0123 1234 5678 9015 4"))
        assertThrows(BadRequestException::class.java) { parseIban("PT50 0000") }
    }
}
