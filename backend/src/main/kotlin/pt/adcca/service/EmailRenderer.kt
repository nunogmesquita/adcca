package pt.adcca.service

import org.slf4j.LoggerFactory
import org.springframework.beans.factory.annotation.Value
import org.springframework.stereotype.Component
import org.springframework.web.util.HtmlUtils
import org.thymeleaf.ITemplateEngine
import org.thymeleaf.context.Context
import pt.adcca.service.EmailRenderer.Companion.TEMPLATE_DIR

/** A rendered transactional email: plain-text [subject] and the full [html] body. */
data class RenderedEmail(val subject: String, val html: String)

/**
 * Renders the classpath Thymeleaf email templates under [TEMPLATE_DIR]. Every template wraps
 * itself in the shared `layout.html`, whose header/footer need the common variables added here
 * (logo origin and association contacts). The subject is the template's `<title>`, so subject
 * and body live in the same file; it is HTML-unescaped because Thymeleaf escapes the values.
 */
@Component
class EmailRenderer(
    private val templateEngine: ITemplateEngine,
    @Value($$"${app.email.asset-base-url:http://localhost:5173}") private val assetBaseUrl: String,
    @Value($$"${app.receipt.assoc-address:Rua do Instituto Nun'Alvres, Caldas da Saúde, 4780-035, Areias}") private val assocAddress: String,
    @Value($$"${app.receipt.assoc-email:info@adcca.pt}") private val assocEmail: String,
    @Value($$"${app.receipt.assoc-website:www.adcca.pt}") private val assocWebsite: String,
) {

    private val log = LoggerFactory.getLogger(EmailRenderer::class.java)

    /**
     * Renders [template] (a file name under [TEMPLATE_DIR], without extension) with [variables].
     * Returns null — after logging — if rendering fails, so a broken template skips the email
     * instead of failing the surrounding business operation.
     */
    fun render(template: String, variables: Map<String, Any?>): RenderedEmail? {
        val context = Context().apply {
            setVariables(variables)
            setVariable("assetBaseUrl", assetBaseUrl.trimEnd('/'))
            setVariable("assocAddress", assocAddress)
            setVariable("assocEmail", assocEmail)
            setVariable("assocWebsite", assocWebsite)
        }
        return try {
            val html = templateEngine.process("$TEMPLATE_DIR/$template", context)
            val subject = TITLE_REGEX.find(html)?.groupValues?.get(1)?.trim()
                ?: error("Email template '$template' has no <title> (used as the subject)")
            RenderedEmail(subject = HtmlUtils.htmlUnescape(subject), html = html)
        } catch (@Suppress("TooGenericExceptionCaught") e: Exception) {
            log.error("Failed to render email template {}: {}", template, e.message, e)
            null
        }
    }

    companion object {
        const val TEMPLATE_DIR = "email"
        private val TITLE_REGEX = Regex("<title>(.*?)</title>", RegexOption.DOT_MATCHES_ALL)
    }
}
