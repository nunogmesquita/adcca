package pt.adcca.service.letters

import org.jsoup.Jsoup
import org.jsoup.nodes.Document
import org.jsoup.nodes.Entities
import org.jsoup.safety.Cleaner
import org.jsoup.safety.Safelist

/**
 * Keeps only what the shared rich-text editor produces: paragraphs, headings, lists, bold,
 * italic, underline, links and text alignment. Everything else, scripts and event handlers
 * included, is dropped.
 */
object LetterHtmlSanitizer {

    private val ALIGN = Regex("""text-align\s*:\s*(left|center|right|justify)""", RegexOption.IGNORE_CASE)
    private val ALIGNABLE = listOf("p", "h2", "h3")

    private val safelist: Safelist = Safelist()
        .addTags("p", "br", "strong", "b", "em", "i", "u", "h2", "h3", "ul", "ol", "li", "a")
        .addAttributes("a", "href")
        .addProtocols("a", "href", "http", "https", "mailto")
        .apply { ALIGNABLE.forEach { addAttributes(it, "style") } }

    /** Clean HTML to store. */
    fun clean(html: String): String = cleanDocument(html).body().html()

    /** Clean, well-formed XHTML for Flying Saucer. */
    fun toXhtml(html: String): String {
        val doc = cleanDocument(html)
        doc.outputSettings()
            .syntax(Document.OutputSettings.Syntax.xml)
            .escapeMode(Entities.EscapeMode.xhtml)
            .charset(Charsets.UTF_8)
            .prettyPrint(false)
        return doc.body().html()
    }

    private fun cleanDocument(html: String): Document {
        val dirty = Jsoup.parseBodyFragment(html)
        val clean = Cleaner(safelist).clean(dirty)
        clean.select("[style]").forEach { el ->
            val align = ALIGN.find(el.attr("style"))?.groupValues?.get(1)?.lowercase()
            if (align == null) el.removeAttr("style") else el.attr("style", "text-align: $align")
        }
        clean.outputSettings().prettyPrint(false)
        return clean
    }
}
