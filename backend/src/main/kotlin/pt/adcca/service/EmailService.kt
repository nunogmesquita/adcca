package pt.adcca.service

import org.slf4j.LoggerFactory
import org.springframework.beans.factory.annotation.Value
import org.springframework.stereotype.Service
import pt.adcca.model.Invoice
import pt.adcca.model.InvoiceLineItem
import pt.adcca.model.Parent
import pt.adcca.repository.EmailTemplateRepository
import software.amazon.awssdk.services.ses.SesClient
import software.amazon.awssdk.services.ses.model.Body
import software.amazon.awssdk.services.ses.model.Content
import software.amazon.awssdk.services.ses.model.Destination
import software.amazon.awssdk.services.ses.model.Message
import software.amazon.awssdk.services.ses.model.SendEmailRequest

/**
 * Sends transactional emails via AWS SES using DB-stored templates.
 *
 * TODO: For production, ensure the sender email is verified in SES
 *       and the account is out of sandbox mode.
 */
@Service
class EmailService(
    private val sesClient: SesClient,
    private val emailTemplateRepository: EmailTemplateRepository,
    @Value($$"${app.email.sender:noreply@adcca.pt}") private val senderEmail: String,
    @Value($$"${app.email.enabled:false}") private val enabled: Boolean,
) {

    private val log = LoggerFactory.getLogger(EmailService::class.java)

    fun sendPaymentEmail(invoice: Invoice, parent: Parent, payLinkUrl: String) {
        if (!enabled) {
            log.debug("Email disabled, skipping payment email for invoice {}", invoice.id)
            return
        }

        val template = emailTemplateRepository.findByTemplateKey(TEMPLATE_PAYMENT_NOTIFICATION)
        if (template == null) {
            log.error("Email template not found: {}", TEMPLATE_PAYMENT_NOTIFICATION)
            return
        }

        val html = renderTemplate(template.bodyHtml, invoice, parent, payLinkUrl)
        val subject = renderSubject(template.subject, invoice)

        sendEmail(parent.email, subject, html)
        log.info("Payment email sent to {} for invoice {}", parent.email, invoice.id)
    }

    fun sendReceiptEmail(invoice: Invoice, parent: Parent) {
        if (!enabled) {
            log.debug("Email disabled, skipping receipt email for invoice {}", invoice.id)
            return
        }

        val template = emailTemplateRepository.findByTemplateKey(TEMPLATE_PAYMENT_RECEIPT)
        if (template == null) {
            log.error("Email template not found: {}", TEMPLATE_PAYMENT_RECEIPT)
            return
        }

        val html = renderTemplate(template.bodyHtml, invoice, parent, null)
        val subject = renderSubject(template.subject, invoice)

        sendEmail(parent.email, subject, html)
        log.info("Receipt email sent to {} for invoice {}", parent.email, invoice.id)
    }

    fun renderTemplate(bodyHtml: String, invoice: Invoice, parent: Parent, payLinkUrl: String?): String {
        val lineItemsTable = buildLineItemsTable(invoice.lineItems)

        return bodyHtml
            .replace("{{parent_name}}", parent.name)
            .replace("{{amount}}", invoice.grossAmount.toPlainString())
            .replace("{{net_amount}}", invoice.netAmount.toPlainString())
            .replace("{{month}}", formatMonth(invoice.referenceMonth))
            .replace("{{credit_applied}}", invoice.creditApplied.toPlainString())
            .replace("{{pay_link}}", payLinkUrl ?: "")
            .replace("{{line_items_table}}", lineItemsTable)
            .let { html ->
                // Remove conditional credit block if no credit applied
                if (invoice.creditApplied.signum() == 0) {
                    html.replace(
                        Regex("\\{\\{#credit_applied}}.*?\\{\\{/credit_applied}}", RegexOption.DOT_MATCHES_ALL),
                        "",
                    )
                } else {
                    html.replace("{{#credit_applied}}", "").replace("{{/credit_applied}}", "")
                }
            }
    }

    fun renderSubject(subject: String, invoice: Invoice): String {
        return subject.replace("{{month}}", formatMonth(invoice.referenceMonth))
    }

    private fun buildLineItemsTable(lineItems: List<InvoiceLineItem>): String {
        if (lineItems.isEmpty()) return ""
        val rows = lineItems.joinToString("") { item ->
            "<tr><td style=\"padding:4px 8px\">${item.description}</td>" +
                "<td style=\"padding:4px 8px;text-align:right\">${item.amount.toPlainString()} EUR</td></tr>"
        }
        return "<table style=\"width:100%;border-collapse:collapse;margin:12px 0\">" +
            "<thead><tr><th style=\"text-align:left;padding:4px 8px;border-bottom:1px solid #ddd\">Descrição</th>" +
            "<th style=\"text-align:right;padding:4px 8px;border-bottom:1px solid #ddd\">Valor</th></tr></thead>" +
            "<tbody>$rows</tbody></table>"
    }

    private fun sendEmail(to: String, subject: String, htmlBody: String) {
        val request = SendEmailRequest.builder()
            .source(senderEmail)
            .destination(Destination.builder().toAddresses(to).build())
            .message(
                Message.builder()
                    .subject(Content.builder().data(subject).charset("UTF-8").build())
                    .body(Body.builder().html(Content.builder().data(htmlBody).charset("UTF-8").build()).build())
                    .build(),
            )
            .build()

        sesClient.sendEmail(request)
    }

    private fun formatMonth(referenceMonth: String): String {
        val parts = referenceMonth.split("-")
        val months = listOf(
            "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
            "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
        )
        val monthIndex = parts.getOrNull(1)?.toIntOrNull()?.minus(1) ?: return referenceMonth
        return "${months.getOrElse(monthIndex) { referenceMonth }} ${parts[0]}"
    }

    companion object {
        const val TEMPLATE_PAYMENT_NOTIFICATION = "PAYMENT_NOTIFICATION"
        const val TEMPLATE_PAYMENT_RECEIPT = "PAYMENT_RECEIPT"
    }
}
