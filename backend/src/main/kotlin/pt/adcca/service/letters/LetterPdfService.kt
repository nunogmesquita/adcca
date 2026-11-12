package pt.adcca.service.letters

import java.text.Normalizer
import java.time.LocalDate
import org.springframework.stereotype.Service
import pt.adcca.config.LetterheadProperties
import pt.adcca.model.LetterContent
import pt.adcca.service.PdfTemplateSupport
import pt.adcca.service.PdfTemplateSupport.esc
import pt.adcca.service.SettingsService

/** What one ofício prints: its content, date and the values typed for its blanks. */
data class LetterPrint(
    val date: LocalDate,
    val content: LetterContent,
    val fieldValues: Map<String, String>,
)

/** Renders an ofício on the association's letterhead, header and footer on every page. */
@Service
class LetterPdfService(
    private val letterhead: LetterheadProperties,
    private val settingsService: SettingsService,
) {

    private val template by lazy { PdfTemplateSupport.loadTemplate(TEMPLATE_PATH) }
    private val logo by lazy { PdfTemplateSupport.logoDataUri(LOGO_PATH) }

    fun generate(letter: LetterPrint): ByteArray = PdfTemplateSupport.renderPdf(html(letter))

    internal fun html(letter: LetterPrint): String {
        val c = letter.content
        val subject = LetterPlaceholders.fillText(c.subject, c.fields, letter.fieldValues)
        return template
            .replace("{{title}}", esc(subject ?: "Ofício"))
            .replace("{{logo_src}}", logo)
            .replace("{{name}}", esc(letterhead.name))
            .replace("{{motto}}", esc(letterhead.motto))
            .replace("{{footer}}", letterhead.footerLines.joinToString("<br/>") { esc(it) })
            .replace("{{content}}", content(letter, subject))
    }

    private fun content(letter: LetterPrint, subject: String?): String {
        val c = letter.content
        val values = letter.fieldValues
        val settings by lazy { settingsService.getSettings() }
        return buildString {
            val recipient = LetterPlaceholders.fillText(c.recipient, c.fields, values)
            if (c.showRecipient && !recipient.isNullOrBlank()) {
                append("<div class=\"recipient\">").append(lines(recipient)).append("</div>")
            }
            if (c.showDate) {
                append("<div class=\"date\">")
                append(esc("${letterhead.place}, ${LetterPlaceholders.longDate(letter.date)}"))
                append("</div>")
            }
            if (c.showSubject && !subject.isNullOrBlank()) {
                append("<div class=\"subject\"><strong>Assunto:</strong> ").append(esc(subject)).append("</div>")
            }
            val body = LetterPlaceholders.fillHtml(c.bodyHtml, c.fields, values)
            append("<div class=\"body\">").append(LetterHtmlSanitizer.toXhtml(body)).append("</div>")
            val closing = LetterPlaceholders.fillText(c.closing, c.fields, values)
            if (c.showClosing && !closing.isNullOrBlank()) {
                append("<div class=\"closing\">").append(esc(closing)).append("</div>")
            }
            if (c.showSignature) {
                val name = c.signerName ?: settings.letterSignerName
                val role = c.signerRole ?: settings.letterSignerRole
                append("<div class=\"signature\">")
                append("<div>").append(esc(name)).append("</div>")
                if (role.isNotBlank()) append("<div class=\"signer-role\">").append(esc(role)).append("</div>")
                append("</div>")
            }
        }
    }

    private fun lines(text: String) = text.lines().joinToString("<br/>") { esc(it.trim()) }

    companion object {
        private const val TEMPLATE_PATH = "letterhead/letter.html"
        private const val LOGO_PATH = "receipt/logo-adcca.png"
        private val NON_ALNUM = Regex("[^a-z0-9]+")
        private val MARKS = Regex("\\p{M}+")

        /** `assunto-AAAA-MM-DD.pdf`, ASCII only. */
        fun fileName(subject: String?, date: LocalDate): String {
            val slug = Normalizer.normalize(subject.orEmpty(), Normalizer.Form.NFD)
                .replace(MARKS, "")
                .lowercase()
                .replace(NON_ALNUM, "-")
                .trim('-')
                .take(MAX_SLUG)
                .trim('-')
                .ifEmpty { "oficio" }
            return "$slug-$date.pdf"
        }

        private const val MAX_SLUG = 80
    }
}
