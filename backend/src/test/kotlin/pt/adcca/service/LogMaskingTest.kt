package pt.adcca.service

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class LogMaskingTest {

    @Test
    fun `keeps the first character and the domain`() {
        assertEquals("j***@gmail.com", maskEmail("joana.silva@gmail.com"))
    }

    @Test
    fun `never echoes something that is not an address`() {
        assertEquals("-", maskEmail(null))
        assertEquals("-", maskEmail(" "))
        assertEquals("***", maskEmail("no-at-sign"))
        assertEquals("***", maskEmail("@domain.pt"))
    }
}
