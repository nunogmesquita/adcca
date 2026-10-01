package pt.adcca.service

import jakarta.mail.Session
import jakarta.mail.internet.InternetAddress
import jakarta.mail.internet.MimeBodyPart
import jakarta.mail.internet.MimeMessage
import jakarta.mail.internet.MimeMultipart
import jakarta.mail.util.ByteArrayDataSource
import java.io.ByteArrayOutputStream
import java.time.LocalDate
import java.time.Period
import java.util.Properties
import org.slf4j.LoggerFactory
import org.springframework.beans.factory.annotation.Value
import org.springframework.stereotype.Service
import pt.adcca.controller.dto.ContactRequest
import pt.adcca.model.Athlete
import pt.adcca.model.Invoice
import pt.adcca.model.InvoiceLineItem
import pt.adcca.model.Parent
import pt.adcca.repository.EmailTemplateRepository
import software.amazon.awssdk.core.SdkBytes
import software.amazon.awssdk.services.sesv2.SesV2Client
import software.amazon.awssdk.services.sesv2.model.Body
import software.amazon.awssdk.services.sesv2.model.Content
import software.amazon.awssdk.services.sesv2.model.Destination
import software.amazon.awssdk.services.sesv2.model.EmailContent
import software.amazon.awssdk.services.sesv2.model.Message
import software.amazon.awssdk.services.sesv2.model.RawMessage
import software.amazon.awssdk.services.sesv2.model.SendEmailRequest

/**
 * Sends transactional emails via AWS SES using DB-stored templates.
 *
 * TODO: For production, ensure the sender email is verified in SES
 *       and the account is out of sandbox mode.
 */
@Service
@Suppress("TooManyFunctions") // Cohesive email dispatcher: one send* method per transactional email
class EmailService(
    private val sesClient: SesV2Client,
    private val emailTemplateRepository: EmailTemplateRepository,
    @Value($$"${app.email.sender:info@adcca.pt}") private val senderEmail: String,
    @Value($$"${app.email.enabled:false}") private val enabled: Boolean,
    @Value($$"${app.email.contact-recipient:info@adcca.pt}") private val contactRecipient: String,
) {

    private val log = LoggerFactory.getLogger(EmailService::class.java)

    fun sendContactFormEmail(request: ContactRequest) {
        if (!enabled) {
            log.debug("Email disabled, skipping contact form email from {}", request.name)
            return
        }

        val formSubject = request.subject ?: "Contacto via website"
        val subject = "[$formSubject] Mensagem de ${request.name}"

        val html = buildContactEmailHtml(request)
        sendEmail(contactRecipient, subject, html)
        log.info("Contact form email sent from {} ({})", request.name, request.phone)
    }

    private fun buildContactEmailHtml(request: ContactRequest): String {
        return """
            <div style="font-family:sans-serif;max-width:600px;margin:0 auto">
                <h2 style="color:#333">Nova mensagem de contacto</h2>
                <table style="width:100%;border-collapse:collapse;margin:16px 0">
                    <tr>
                        <td style="padding:8px;font-weight:bold;border-bottom:1px solid #eee">Nome</td>
                        <td style="padding:8px;border-bottom:1px solid #eee">${request.name}</td>
                    </tr>
                    <tr>
                        <td style="padding:8px;font-weight:bold;border-bottom:1px solid #eee">Telefone</td>
                        <td style="padding:8px;border-bottom:1px solid #eee">${request.phone}</td>
                    </tr>
                    <tr>
                        <td style="padding:8px;font-weight:bold;border-bottom:1px solid #eee">Email</td>
                        <td style="padding:8px;border-bottom:1px solid #eee">${request.email ?: "—"}</td>
                    </tr>
                    <tr>
                        <td style="padding:8px;font-weight:bold;border-bottom:1px solid #eee">Assunto</td>
                        <td style="padding:8px;border-bottom:1px solid #eee">${request.subject ?: "—"}</td>
                    </tr>
                </table>
                <div style="background:#f9f9f9;padding:16px;border-left:3px solid #0066cc;margin:16px 0">
                    <p style="margin:0;white-space:pre-wrap">${request.message ?: "Sem mensagem"}</p>
                </div>
            </div>
        """.trimIndent()
    }

    fun sendPaymentEmail(invoice: Invoice, parent: Parent, payLinkUrl: String) {
        if (!enabled) {
            log.debug("Email disabled, skipping payment email for invoice {}", invoice.id)
            return
        }

        val template = findTemplateOrLog(TEMPLATE_PAYMENT_NOTIFICATION) ?: return

        val html = renderTemplate(template.bodyHtml, invoice, parent, payLinkUrl)
        val subject = renderSubject(template.subject, invoice)

        sendEmail(parent.email, subject, html)
        log.info("Payment email sent to {} for invoice {}", parent.email, invoice.id)
    }

    /**
     * Reminds a parent of an unpaid invoice. Reuses the same rendered body/subject as the payment
     * notification but from the DB-stored PAYMENT_REMINDER template. Returns true if the email was
     * dispatched (SES accepted it), false if skipped because email is globally disabled or the
     * template is missing — the bulk reminder caller uses this to tally sent vs skipped.
     */
    fun sendPaymentReminder(invoice: Invoice, parent: Parent): Boolean {
        if (!enabled) {
            log.debug("Email disabled, skipping payment reminder for invoice {}", invoice.id)
            return false
        }

        val template = findTemplateOrLog(TEMPLATE_PAYMENT_REMINDER) ?: return false

        val html = renderTemplate(template.bodyHtml, invoice, parent, invoice.payLinkUrl ?: "")
        val subject = renderSubject(template.subject, invoice)

        sendEmail(parent.email, subject, html)
        log.info("Payment reminder sent to {} for invoice {}", parent.email, invoice.id)
        return true
    }

    /**
     * Notifies a parent that an invoice has been cancelled/voided. The DB-stored INVOICE_CANCELLED
     * template shows the restored-credit note when the invoice carried applied credit (handled by
     * the shared [renderTemplate] conditional block). Suppressed when email is globally disabled.
     */
    fun sendInvoiceCancelled(invoice: Invoice, parent: Parent) {
        if (!enabled) {
            log.debug("Email disabled, skipping cancellation email for invoice {}", invoice.id)
            return
        }

        val template = findTemplateOrLog(TEMPLATE_INVOICE_CANCELLED) ?: return

        val html = renderTemplate(template.bodyHtml, invoice, parent, null)
        val subject = renderSubject(template.subject, invoice)

        sendEmail(parent.email, subject, html)
        log.info("Invoice cancellation email sent to {} for invoice {}", parent.email, invoice.id)
    }

    fun sendReceiptEmail(invoice: Invoice, parent: Parent) {
        if (!enabled) {
            log.debug("Email disabled, skipping receipt email for invoice {}", invoice.id)
            return
        }

        val template = findTemplateOrLog(TEMPLATE_PAYMENT_RECEIPT) ?: return

        val html = renderTemplate(template.bodyHtml, invoice, parent, null)
        val subject = renderSubject(template.subject, invoice)

        sendEmail(parent.email, subject, html)
        log.info("Receipt email sent to {} for invoice {}", parent.email, invoice.id)
    }

    /**
     * Receipt email variant that carries the generated PDF receipt as an attachment. Uses the same
     * DB-stored PAYMENT_RECEIPT template for the HTML body/subject as [sendReceiptEmail], but routes
     * through the raw MIME path so the [pdf] is attached. [receiptNumber] is used only to name the
     * attachment file (e.g. "Recibo_2025_3081.pdf"). Suppressed when email is disabled.
     */
    fun sendReceiptEmailWithPdf(invoice: Invoice, parent: Parent, pdf: ByteArray, receiptNumber: String) {
        if (!enabled) {
            log.debug("Email disabled, skipping receipt email (with PDF) for invoice {}", invoice.id)
            return
        }

        val template = findTemplateOrLog(TEMPLATE_PAYMENT_RECEIPT) ?: return

        val html = renderTemplate(template.bodyHtml, invoice, parent, null)
        val subject = renderSubject(template.subject, invoice)
        val fileName = "Recibo_${receiptNumber.replace('/', '_')}.pdf"

        sendEmailWithAttachment(parent.email, subject, html, pdf, fileName)
        log.info("Receipt email with PDF sent to {} for invoice {}", parent.email, invoice.id)
    }

    fun renderTemplate(bodyHtml: String, invoice: Invoice, parent: Parent, payLinkUrl: String?): String {
        val lineItemsTable = buildLineItemsTable(invoice.lineItems)

        return bodyHtml
            .replace(PLACEHOLDER_PARENT_NAME, parent.name)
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

    private fun findTemplateOrLog(templateKey: String) =
        emailTemplateRepository.findByTemplateKey(templateKey).also {
            if (it == null) log.error("Email template not found: {}", templateKey)
        }

    private fun sendEmail(to: String, subject: String, htmlBody: String) {
        val message = Message.builder()
            .subject(Content.builder().data(subject).charset("UTF-8").build())
            .body(Body.builder().html(Content.builder().data(htmlBody).charset("UTF-8").build()).build())
            .build()

        val request = SendEmailRequest.builder()
            .fromEmailAddress(senderEmail)
            .destination(Destination.builder().toAddresses(to).build())
            .content(EmailContent.builder().simple(message).build())
            .build()

        try {
            sesClient.sendEmail(request)
        } catch (@Suppress("TooGenericExceptionCaught") e: Exception) {
            log.error("Failed to send email to {}: {}", to, e.message, e)
        }
    }

    /**
     * Sends an HTML email with a single binary attachment (e.g. a PDF receipt). Unlike the simple
     * [sendEmail] path, SES v2 cannot carry attachments via `EmailContent.simple`, so this builds a
     * raw MIME multipart/mixed message (HTML body part + attachment part) with Jakarta Mail and
     * hands the serialized bytes to SES as a [RawMessage]. Failures are logged and swallowed so a
     * delivery problem never breaks the surrounding transaction (same contract as [sendEmail]).
     */
    private fun sendEmailWithAttachment(
        to: String,
        subject: String,
        htmlBody: String,
        attachment: ByteArray,
        attachmentName: String,
        attachmentContentType: String = MIME_TYPE_PDF,
    ) {
        try {
            val mimeBytes = buildMimeMessage(to, subject, htmlBody, attachment, attachmentName, attachmentContentType)
            val request = SendEmailRequest.builder()
                .fromEmailAddress(senderEmail)
                .destination(Destination.builder().toAddresses(to).build())
                .content(
                    EmailContent.builder()
                        .raw(RawMessage.builder().data(SdkBytes.fromByteArray(mimeBytes)).build())
                        .build(),
                )
                .build()
            sesClient.sendEmail(request)
        } catch (@Suppress("TooGenericExceptionCaught") e: Exception) {
            log.error("Failed to send email with attachment to {}: {}", to, e.message, e)
        }
    }

    /**
     * Composes a MIME `multipart/mixed` message (UTF-8 HTML body + one binary attachment) and
     * returns its serialized bytes. Uses a session with no transport (SES does the sending).
     */
    private fun buildMimeMessage(
        to: String,
        subject: String,
        htmlBody: String,
        attachment: ByteArray,
        attachmentName: String,
        attachmentContentType: String,
    ): ByteArray {
        val session = Session.getInstance(Properties())
        val message = MimeMessage(session)
        message.setFrom(InternetAddress(senderEmail))
        message.setRecipient(MimeMessage.RecipientType.TO, InternetAddress(to))
        message.setSubject(subject, "UTF-8")

        val htmlPart = MimeBodyPart().apply { setContent(htmlBody, "text/html; charset=UTF-8") }

        val attachmentPart = MimeBodyPart().apply {
            dataHandler = jakarta.activation.DataHandler(ByteArrayDataSource(attachment, attachmentContentType))
            fileName = attachmentName
        }

        message.setContent(
            MimeMultipart().apply {
                addBodyPart(htmlPart)
                addBodyPart(attachmentPart)
            },
        )
        message.saveChanges()

        return ByteArrayOutputStream().use { out ->
            message.writeTo(out)
            out.toByteArray()
        }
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
        const val TEMPLATE_PAYMENT_REMINDER = "PAYMENT_REMINDER"
        const val TEMPLATE_INVOICE_CANCELLED = "INVOICE_CANCELLED"
        const val TEMPLATE_ENROLLMENT_CONFIRMATION = "ENROLLMENT_CONFIRMATION"
        const val TEMPLATE_ENROLLMENT_CHANGES = "ENROLLMENT_CHANGES"
        const val TEMPLATE_COLONIA_CONFIRMATION = "COLONIA_ENROLLMENT_CONFIRMATION"
        const val TEMPLATE_FERIAS_CONFIRMATION = "FERIAS_ENROLLMENT_CONFIRMATION"
        const val TEMPLATE_EQUIPMENT_CONFIRMATION = "EQUIPMENT_ORDER_CONFIRMATION"
        const val TEMPLATE_EQUIPMENT_PICKUP_READY = "EQUIPMENT_PICKUP_READY"
        const val TEMPLATE_OTP_VERIFICATION = "OTP_VERIFICATION"
        const val TEMPLATE_BIRTHDAY_CONGRATULATIONS = "BIRTHDAY_CONGRATULATIONS"
        const val TEMPLATE_WAITLIST_OPENING = "ENROLLMENT_WAITLIST_OPENING"
        const val PLACEHOLDER_PARENT_NAME = "{{parent_name}}"
        const val PLACEHOLDER_ATHLETE_NAME = "{{athlete_name}}"
        const val MIME_TYPE_PDF = "application/pdf"
    }

    fun sendBirthdayEmail(athlete: Athlete, birthday: LocalDate = LocalDate.now()) {
        if (!enabled) {
            log.debug("Email disabled, skipping birthday email for athlete {}", athlete.id)
            return
        }

        val template = findTemplateOrLog(TEMPLATE_BIRTHDAY_CONGRATULATIONS) ?: return

        val age = Period.between(athlete.birthDate, birthday).years
        val subject = renderBirthdayTemplate(template.subject, athlete, age)
        val html = renderBirthdayTemplate(template.bodyHtml, athlete, age)

        sendEmail(athlete.parent.email, subject, html)
        log.info("Birthday email sent to {} for athlete {}", athlete.parent.email, athlete.name)
    }

    private fun renderBirthdayTemplate(content: String, athlete: Athlete, age: Int): String = content
        .replace(PLACEHOLDER_PARENT_NAME, athlete.parent.name)
        .replace(PLACEHOLDER_ATHLETE_NAME, athlete.name)
        .replace("{{athlete_age}}", age.toString())

    fun sendEnrollmentConfirmation(parent: Parent, athleteName: String, activities: List<String>, season: String) {
        if (!enabled) {
            log.debug("Email disabled, skipping enrollment confirmation for {}", parent.email)
            return
        }

        val template = findTemplateOrLog(TEMPLATE_ENROLLMENT_CONFIRMATION) ?: return

        val activitiesList = buildHtmlList(activities)
        val html = template.bodyHtml
            .replace(PLACEHOLDER_PARENT_NAME, parent.name)
            .replace(PLACEHOLDER_ATHLETE_NAME, athleteName)
            .replace("{{activities_list}}", activitiesList)
            .replace("{{season}}", season)

        sendEmail(parent.email, template.subject, html)
        log.info("Enrollment confirmation email sent to {} for athlete {}", parent.email, athleteName)
    }

    /**
     * Notifies a parent of a change to their child's enrollments: activities added and/or removed
     * in a single summary. Suppressed when both lists are empty (no enrollment change to report).
     */
    fun sendEnrollmentChanges(
        parent: Parent,
        athleteName: String,
        added: List<String>,
        removed: List<String>,
        season: String,
    ) {
        if (added.isEmpty() && removed.isEmpty()) {
            log.debug("No enrollment changes for {}, skipping changes email", parent.email)
            return
        }
        if (!enabled) {
            log.debug("Email disabled, skipping enrollment changes for {}", parent.email)
            return
        }

        val template = findTemplateOrLog(TEMPLATE_ENROLLMENT_CHANGES) ?: return

        val html = template.bodyHtml
            .replace(PLACEHOLDER_PARENT_NAME, parent.name)
            .replace(PLACEHOLDER_ATHLETE_NAME, athleteName)
            .replace("{{added_list}}", buildHtmlList(added))
            .replace("{{removed_list}}", buildHtmlList(removed))
            .replace("{{season}}", season)

        sendEmail(parent.email, template.subject.replace(PLACEHOLDER_ATHLETE_NAME, athleteName), html)
        log.info("Enrollment changes email sent to {} for athlete {}", parent.email, athleteName)
    }

    /**
     * Notifies a parent that a spot opened in an activity and their child was promoted from the
     * waiting list to a confirmed enrollment. Uses the same DB-stored template mechanism as the
     * other transactional emails.
     */
    fun sendWaitlistOpening(parent: Parent, athleteName: String, activity: String, season: String) {
        if (!enabled) {
            log.debug("Email disabled, skipping waitlist opening for {}", parent.email)
            return
        }

        val template = findTemplateOrLog(TEMPLATE_WAITLIST_OPENING) ?: return

        val subject = template.subject.replace(PLACEHOLDER_ATHLETE_NAME, athleteName)
        val html = template.bodyHtml
            .replace(PLACEHOLDER_PARENT_NAME, parent.name)
            .replace(PLACEHOLDER_ATHLETE_NAME, athleteName)
            .replace("{{activity}}", activity)
            .replace("{{season}}", season)

        sendEmail(parent.email, subject, html)
        log.info("Waitlist opening email sent to {} for athlete {}", parent.email, athleteName)
    }

    /**
     * Edition (Colónia / Férias) variant of the waitlist-opening notification. Reuses the same
     * ENROLLMENT_WAITLIST_OPENING template; the edition name is rendered into the {{activity}}
     * placeholder and the {{season}} placeholder carries the edition dates.
     */
    fun sendEditionWaitlistOpening(email: String, parentName: String, childName: String, editionName: String) {
        if (!enabled) {
            log.debug("Email disabled, skipping edition waitlist opening for {}", email)
            return
        }

        val template = findTemplateOrLog(TEMPLATE_WAITLIST_OPENING) ?: return

        val subject = template.subject.replace(PLACEHOLDER_ATHLETE_NAME, childName)
        val html = template.bodyHtml
            .replace(PLACEHOLDER_PARENT_NAME, parentName)
            .replace(PLACEHOLDER_ATHLETE_NAME, childName)
            .replace("{{activity}}", editionName)
            .replace("{{season}}", "")

        sendEmail(email, subject, html)
        log.info("Edition waitlist opening email sent to {} for child {}", email, childName)
    }

    fun sendColoniaConfirmation(
        email: String,
        parentName: String,
        childName: String,
        editionName: String,
        dates: String,
    ) {
        if (!enabled) {
            log.debug("Email disabled, skipping colonia confirmation for {}", email)
            return
        }

        val template = findTemplateOrLog(TEMPLATE_COLONIA_CONFIRMATION) ?: return

        val html = template.bodyHtml
            .replace(PLACEHOLDER_PARENT_NAME, parentName)
            .replace("{{child_name}}", childName)
            .replace("{{edition_name}}", editionName)
            .replace("{{dates}}", dates)

        sendEmail(email, template.subject, html)
        log.info("Colonia confirmation email sent to {} for child {}", email, childName)
    }

    fun sendFeriasConfirmation(
        email: String,
        parentName: String,
        childName: String,
        editionName: String,
        tierLabels: List<String>,
    ) {
        if (!enabled) {
            log.debug("Email disabled, skipping ferias confirmation for {}", email)
            return
        }

        val template = findTemplateOrLog(TEMPLATE_FERIAS_CONFIRMATION) ?: return

        val detailsList = buildHtmlList(tierLabels)
        val totalLine = tierLabels.lastOrNull { it.startsWith("Total:") } ?: ""
        val totalAmount = totalLine.removePrefix("Total: ").trim()
        val html = template.bodyHtml
            .replace(PLACEHOLDER_PARENT_NAME, parentName)
            .replace("{{child_name}}", childName)
            .replace("{{edition_name}}", editionName)
            .replace("{{tiers_list}}", detailsList)
            .replace("{{days_list}}", detailsList)
            .replace("{{total_amount}}", totalAmount)

        sendEmail(email, template.subject, html)
        log.info("Ferias confirmation email sent to {} for child {}", email, childName)
    }

    fun sendEquipmentConfirmation(parent: Parent, athleteName: String, items: List<String>) {
        if (!enabled) {
            log.debug("Email disabled, skipping equipment confirmation for {}", parent.email)
            return
        }

        val template = findTemplateOrLog(TEMPLATE_EQUIPMENT_CONFIRMATION) ?: return

        val itemsList = buildHtmlList(items)
        val html = template.bodyHtml
            .replace(PLACEHOLDER_PARENT_NAME, parent.name)
            .replace(PLACEHOLDER_ATHLETE_NAME, athleteName)
            .replace("{{items_list}}", itemsList)

        sendEmail(parent.email, template.subject, html)
        log.info("Equipment confirmation email sent to {} for athlete {}", parent.email, athleteName)
    }

    /**
     * Sends a one-time verification code to [email]. The plaintext [code] is passed in by the
     * caller (which stores only its hash). Suppressed when email is disabled.
     */
    fun sendOtpVerification(email: String, code: String, ttlMinutes: Long) {
        if (!enabled) {
            log.debug("Email disabled, skipping OTP verification for {}", email)
            return
        }

        val template = findTemplateOrLog(TEMPLATE_OTP_VERIFICATION) ?: return

        val html = template.bodyHtml
            .replace("{{code}}", code)
            .replace("{{ttl_minutes}}", ttlMinutes.toString())

        sendEmail(email, template.subject, html)
        log.info("OTP verification email sent to {}", email)
    }

    /**
     * Notifies a recipient (a parent or a coach) that their equipment order is ready for pickup at
     * HQ. Returns true if the email was actually dispatched; false when email is disabled or the
     * template is missing. The caller is responsible for recording the send on the order.
     */
    fun sendEquipmentPickupReady(
        recipientEmail: String,
        recipientName: String,
        items: List<String>,
    ): Boolean {
        if (!enabled) {
            log.debug("Email disabled, skipping equipment pickup email for {}", recipientEmail)
            return false
        }

        val template = findTemplateOrLog(TEMPLATE_EQUIPMENT_PICKUP_READY) ?: return false

        val html = template.bodyHtml
            .replace("{{recipient_name}}", recipientName)
            .replace("{{items_list}}", buildHtmlList(items))

        sendEmail(recipientEmail, template.subject, html)
        log.info("Equipment pickup email sent to {}", recipientEmail)
        return true
    }

    private fun buildHtmlList(items: List<String>): String {
        if (items.isEmpty()) return ""
        val listItems = items.joinToString("") { "<li>$it</li>" }
        return "<ul>$listItems</ul>"
    }
}
