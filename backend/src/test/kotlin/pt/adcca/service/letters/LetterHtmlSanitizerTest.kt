package pt.adcca.service.letters

import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.Test

class LetterHtmlSanitizerTest {

    @Test
    fun `drops scripts and event handlers`() {
        val clean = LetterHtmlSanitizer.clean("""<p onclick="alert(1)">Olá</p><script>alert(2)</script>""")

        assertThat(clean).isEqualTo("<p>Olá</p>")
    }

    @Test
    fun `keeps text alignment and drops every other style`() {
        val clean = LetterHtmlSanitizer.clean(
            """<p style="color: red; text-align: justify">A</p><p style="color: red">B</p>""",
        )

        assertThat(clean).isEqualTo("""<p style="text-align: justify">A</p><p>B</p>""")
    }

    @Test
    fun `keeps the formatting the editor produces`() {
        val html = "<h2>T</h2><p><strong>b</strong> <em>i</em> <u>u</u></p><ul><li>x</li></ul>"

        assertThat(LetterHtmlSanitizer.clean(html)).isEqualTo(html)
    }

    @Test
    fun `drops javascript links`() {
        val clean = LetterHtmlSanitizer.clean("""<p><a href="javascript:alert(1)">x</a></p>""")

        assertThat(clean).doesNotContain("javascript")
    }

    @Test
    fun `writes well-formed XHTML`() {
        val xhtml = LetterHtmlSanitizer.toXhtml("<p>Linha<br>seguinte &amp; mais</p>")

        assertThat(xhtml).isEqualTo("<p>Linha<br />seguinte &amp; mais</p>")
    }
}
