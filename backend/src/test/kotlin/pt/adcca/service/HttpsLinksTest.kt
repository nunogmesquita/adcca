package pt.adcca.service

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.ValueSource
import pt.adcca.error.BadRequestException

class HttpsLinksTest {

    @Test
    fun `keeps a trimmed https link`() {
        assertEquals("https://chat.whatsapp.com/abc", HttpsLinks.required("  https://chat.whatsapp.com/abc "))
    }

    @ParameterizedTest
    @ValueSource(
        strings = [
            "javascript:alert(1)",
            "JavaScript:alert(document.cookie)",
            "data:text/html,<script>alert(1)</script>",
            "http://adcca.pt",
            "https://",
            "//evil.example",
            "not a url",
        ],
    )
    fun `rejects anything that is not https with a host`(url: String) {
        assertThrows(BadRequestException::class.java) { HttpsLinks.required(url) }
    }

    @Test
    fun `an optional link may be blank`() {
        assertNull(HttpsLinks.optional(null))
        assertNull(HttpsLinks.optional("   "))
        assertThrows(BadRequestException::class.java) { HttpsLinks.optional("javascript:alert(1)") }
    }
}
