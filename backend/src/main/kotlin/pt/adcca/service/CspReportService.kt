package pt.adcca.service

import com.fasterxml.jackson.databind.JsonNode
import com.fasterxml.jackson.databind.ObjectMapper
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Service

/**
 * Turns the browser's Content-Security-Policy violation reports into WARN log lines, so they reach
 * the daily WARN digest: what the policy refused (`disposition=enforce`), and what a stricter one
 * sent beside it would refuse (`disposition=report`). Reads both formats: `report-uri`
 * (`{"csp-report": {...}}`) and the Reporting API (`[{"type": "csp-violation", "body": {...}}]`).
 *
 * The sender is anyone on the internet, so the body is untrusted: anything that is not a report is
 * ignored, URLs lose their query and fragment, and every field is trimmed.
 */
@Service
class CspReportService(private val objectMapper: ObjectMapper) {

    private val log = LoggerFactory.getLogger(CspReportService::class.java)

    fun report(body: String, userAgent: String?) {
        if (body.length > MAX_BODY) return
        val root = runCatching { objectMapper.readTree(body) }.getOrNull() ?: return
        violations(root).take(MAX_REPORTS).forEach { log(it, userAgent) }
    }

    private fun violations(root: JsonNode): List<Violation> = when {
        root.has("csp-report") -> listOfNotNull(legacy(root["csp-report"]))
        root.isArray -> root.filter { it.path("type").asText() == "csp-violation" }.mapNotNull { modern(it["body"]) }
        else -> emptyList()
    }

    private fun legacy(report: JsonNode?): Violation? = report?.takeIf { it.isObject }?.let {
        Violation(
            directive = it.text("effective-directive").ifEmpty { it.text("violated-directive") },
            blocked = it.text("blocked-uri"),
            page = it.text("document-uri"),
            source = it.text("source-file"),
            line = it.text("line-number"),
            disposition = it.text("disposition"),
        )
    }

    private fun modern(body: JsonNode?): Violation? = body?.takeIf { it.isObject }?.let {
        Violation(
            directive = it.text("effectiveDirective"),
            blocked = it.text("blockedURL"),
            page = it.text("documentURL"),
            source = it.text("sourceFile"),
            line = it.text("lineNumber"),
            disposition = it.text("disposition"),
        )
    }

    private fun log(violation: Violation, userAgent: String?) {
        log.warn(
            "{} {} blocked={} (page={}, source={}:{}, disposition={}, ua={})",
            CSP_VIOLATION_MARKER,
            clean(violation.directive).ifEmpty { "-" },
            cleanUrl(violation.blocked),
            cleanUrl(violation.page),
            cleanUrl(violation.source),
            clean(violation.line).ifEmpty { "-" },
            clean(violation.disposition).ifEmpty { "-" },
            clean(userAgent.orEmpty()),
        )
    }

    private fun JsonNode.text(field: String): String = path(field).asText("")

    private fun clean(text: String): String = CONTROL_CHARACTERS.replace(text, " ").trim().take(FIELD_LIMIT)

    private fun cleanUrl(url: String): String = clean(url.substringBefore('?').substringBefore('#')).ifEmpty { "-" }

    private data class Violation(
        val directive: String,
        val blocked: String,
        val page: String,
        val source: String,
        val line: String,
        val disposition: String,
    )

    companion object {
        /** Stable token at the start of every violation line, for searching the logs and the digest. */
        const val CSP_VIOLATION_MARKER = "CSP_VIOLATION"

        private const val MAX_BODY = 16_384
        private const val MAX_REPORTS = 5
        private const val FIELD_LIMIT = 160
        private val CONTROL_CHARACTERS = Regex("\\p{Cntrl}+")
    }
}
