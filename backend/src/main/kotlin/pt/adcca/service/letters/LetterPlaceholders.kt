package pt.adcca.service.letters

import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.time.format.DateTimeParseException
import java.util.Locale
import pt.adcca.model.LetterContent
import pt.adcca.model.LetterField
import pt.adcca.model.LetterFieldType

/** The {{key}} blanks of an ofício: finding them in its text and filling them in. */
object LetterPlaceholders {

    private val PLACEHOLDER = Regex("""\{\{\s*([\p{L}\p{N}_]+)\s*\}\}""")
    private val LONG_DATE = DateTimeFormatter.ofPattern("d 'de' MMMM 'de' yyyy", Locale.of("pt", "PT"))

    fun longDate(date: LocalDate): String = LONG_DATE.format(date)

    /** Keys in order of first appearance across subject, recipient, closing and body. */
    fun keysIn(content: LetterContent): List<String> =
        listOfNotNull(content.subject, content.recipient, content.closing, content.bodyHtml)
            .flatMap { text -> PLACEHOLDER.findAll(text).map { it.groupValues[1] } }
            .distinct()

    /**
     * The fields the text actually uses. A key that is still in the text keeps the label and type
     * given to it; a new key gets its own name as label and the Texto type.
     */
    fun detectFields(content: LetterContent, given: List<LetterField>): List<LetterField> {
        val byKey = given.associateBy { it.key }
        return keysIn(content).map { key ->
            byKey[key]?.let { it.copy(label = it.label.trim().ifBlank { humanize(key) }) }
                ?: LetterField(key = key, label = humanize(key))
        }
    }

    /** Fills plain text such as the subject or recipient. */
    fun fillText(text: String?, fields: List<LetterField>, values: Map<String, String>): String? =
        text?.let { replace(it, fields, values) { value -> value } }

    /** Fills body HTML: values are escaped and a long text keeps its line breaks. */
    fun fillHtml(html: String, fields: List<LetterField>, values: Map<String, String>): String =
        replace(html, fields, values) { value -> escapeHtml(value).replace("\n", "<br>") }

    private fun replace(
        text: String,
        fields: List<LetterField>,
        values: Map<String, String>,
        encode: (String) -> String,
    ): String {
        val byKey = fields.associateBy { it.key }
        return PLACEHOLDER.replace(text) { match ->
            val key = match.groupValues[1]
            val field = byKey[key] ?: LetterField(key = key, label = humanize(key))
            val raw = values[key]?.trim().orEmpty()
            encode(if (raw.isEmpty()) "[${field.label}]" else display(field, raw))
        }
    }

    private fun display(field: LetterField, raw: String): String =
        if (field.type == LetterFieldType.DATE) {
            try {
                longDate(LocalDate.parse(raw))
            } catch (_: DateTimeParseException) {
                raw
            }
        } else {
            raw
        }

    private fun humanize(key: String): String =
        key.replace('_', ' ').replaceFirstChar { it.uppercase() }

    private fun escapeHtml(s: String): String = s
        .replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
        .replace("\"", "&quot;")
}
