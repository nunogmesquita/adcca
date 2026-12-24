package pt.adcca.service

import jakarta.mail.Session
import jakarta.mail.internet.InternetAddress
import jakarta.mail.internet.MimeBodyPart
import jakarta.mail.internet.MimeMessage
import jakarta.mail.internet.MimeMultipart
import jakarta.mail.util.ByteArrayDataSource
import java.io.ByteArrayOutputStream
import java.math.BigDecimal
import java.time.LocalDate
import java.time.Period
import java.util.Properties
import org.slf4j.LoggerFactory
import org.springframework.beans.factory.annotation.Value
import org.springframework.stereotype.Service
import org.springframework.transaction.support.TransactionSynchronization
import org.springframework.transaction.support.TransactionSynchronizationManager
import pt.adcca.config.BusinessTime
import pt.adcca.controller.dto.ContactRequest
import pt.adcca.model.Athlete
import pt.adcca.model.IfthenpayTransaction
import pt.adcca.model.Invoice
import pt.adcca.model.OrderItem
import pt.adcca.model.Parent
import pt.adcca.model.ShopOrder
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
 * Sends transactional emails via AWS SES. Content comes from the classpath Thymeleaf templates
 * rendered by [EmailRenderer]; each send method only gathers the template variables.
 */
@Service
@Suppress("TooManyFunctions", "LargeClass") // Cohesive email dispatcher: one send* method per transactional email
class EmailService(
    private val sesClient: SesV2Client,
    private val emailRenderer: EmailRenderer,
    @Value($$"${app.email.sender:info@adcca.pt}") private val senderEmail: String,
    @Value($$"${app.email.enabled:false}") private val enabled: Boolean,
    @Value($$"${app.email.contact-recipient:info@adcca.pt}") private val contactRecipient: String,
    /** Where the bell's notifications are emailed: SSM /adcca/notification-email in production. */
    @Value($$"${app.email.notification-recipient:${app.email.contact-recipient:info@adcca.pt}}")
    private val notificationRecipient: String = contactRecipient,
    @org.springframework.beans.factory.annotation.Qualifier(pt.adcca.config.AsyncConfiguration.AFTER_COMMIT_EXECUTOR)
    private val sender: org.springframework.core.task.TaskExecutor = org.springframework.core.task.SyncTaskExecutor(),
) {

    private val log = LoggerFactory.getLogger(EmailService::class.java)

    fun sendContactFormEmail(request: ContactRequest) {
        if (!enabled) {
            log.debug("Email disabled, skipping contact form email from {}", request.name)
            return
        }

        val email = emailRenderer.render(
            TEMPLATE_CONTACT_FORM,
            mapOf(
                "formSubject" to (request.subject ?: "Contacto via website"),
                "name" to request.name,
                "phone" to request.phone,
                "email" to request.email,
                "subject" to request.subject,
                "message" to request.message,
            ),
        ) ?: return

        // Lets the club answer the visitor straight from its inbox.
        sendEmail(contactRecipient, email.subject, email.html, replyTo = request.email)
        log.info("Contact form email sent")
    }

    /**
     * The monthly payment email: Vencimento, the Multibanco reference, the MB WAY button and the
     * Nota de Pagamento PDF as an attachment (when [notice] has one).
     */
    fun sendPaymentEmail(invoice: Invoice, parent: Parent, notice: PaymentNotice) {
        if (!enabled) {
            log.debug("Email disabled, skipping payment email for invoice {}", invoice.id)
            return
        }

        val email = renderInvoiceEmail(TEMPLATE_PAYMENT_NOTIFICATION, invoice, parent, notice) ?: return

        sendWithNote(parent.email, email, notice)
        log.info("Payment email sent to {} for invoice {}", maskEmail(parent.email), invoice.id)
    }

    /**
     * Reminds a parent of an unpaid invoice, with the same invoice variables as the payment
     * notification. Returns true if the email was dispatched (SES accepted it), false if skipped
     * because email is globally disabled or the template failed to render — the bulk reminder
     * caller uses this to tally sent vs skipped.
     */
    fun sendPaymentReminder(invoice: Invoice, parent: Parent, notice: PaymentNotice): Boolean {
        if (!enabled) {
            log.debug("Email disabled, skipping payment reminder for invoice {}", invoice.id)
            return false
        }

        val email = renderInvoiceEmail(TEMPLATE_PAYMENT_REMINDER, invoice, parent, notice) ?: return false

        sendWithNote(parent.email, email, notice)
        log.info("Payment reminder sent to {} for invoice {}", maskEmail(parent.email), invoice.id)
        return true
    }

    /**
     * Tells a parent about the invoices one action cancelled, in a single email: the one-invoice
     * "Fatura anulada" email, or one listing every month when there are several.
     */
    fun sendInvoicesCancelled(parentEmail: String, parentName: String, invoices: List<CancelledInvoice>) {
        if (invoices.isEmpty()) return
        if (!enabled) {
            log.debug("Email disabled, skipping cancellation email for {} invoice(s)", invoices.size)
            return
        }

        val sorted = invoices.sortedBy { it.referenceMonth }
        val credit = sorted.sumOf { it.creditApplied }.takeIf { it.signum() != 0 }?.toPlainString()
        val email = if (sorted.size == 1) {
            emailRenderer.render(
                TEMPLATE_INVOICE_CANCELLED,
                mapOf(
                    "parentName" to parentName,
                    "month" to formatMonth(sorted[0].referenceMonth),
                    "creditApplied" to credit,
                ),
            )
        } else {
            emailRenderer.render(
                TEMPLATE_INVOICES_CANCELLED,
                mapOf(
                    "parentName" to parentName,
                    "months" to sorted.map { formatMonth(it.referenceMonth) },
                    "creditRestored" to credit,
                ),
            )
        } ?: return

        sendEmail(parentEmail, email.subject, email.html)
        log.info("Invoice cancellation email sent to {} for {} invoice(s)", maskEmail(parentEmail), sorted.size)
    }

    /**
     * Tells the parent that a payment could not settle its invoice and was added to their credit,
     * and tells the club so it can offer a refund if the parent asks. [reason] is a short Portuguese
     * phrase, e.g. "a fatura já estava paga". Suppressed when email is globally disabled.
     */
    fun sendPaymentCredited(
        invoice: Invoice,
        parent: Parent,
        amount: BigDecimal,
        method: String,
        orderId: String,
        reason: String,
    ) {
        if (!enabled) {
            log.debug("Email disabled, skipping credited-payment emails for invoice {}", invoice.id)
            return
        }
        val month = formatMonth(invoice.referenceMonth)
        val parentEmail = emailRenderer.render(
            TEMPLATE_PAYMENT_CREDITED,
            mapOf(
                "parentName" to parent.name,
                "month" to month,
                "amount" to amount.toPlainString(),
                "reason" to reason,
            ),
        )
        if (parentEmail != null) sendEmail(parent.email, parentEmail.subject, parentEmail.html)

        val clubEmail = emailRenderer.render(
            TEMPLATE_PAYMENT_CREDITED_CLUB,
            mapOf(
                "parentName" to parent.name,
                "parentEmail" to parent.email,
                "month" to month,
                "invoiceId" to invoice.id.toString(),
                "amount" to amount.toPlainString(),
                "method" to method,
                "orderId" to orderId,
                "reason" to reason,
            ),
        )
        if (clubEmail != null) sendEmail(contactRecipient, clubEmail.subject, clubEmail.html)
        log.info("Credited-payment emails sent for invoice {} (parent {})", invoice.id, maskEmail(parent.email))
    }

    fun sendReceiptEmail(invoice: Invoice, parent: Parent) {
        if (!enabled) {
            log.debug("Email disabled, skipping receipt email for invoice {}", invoice.id)
            return
        }

        val email = renderInvoiceEmail(TEMPLATE_PAYMENT_RECEIPT, invoice, parent, null) ?: return

        sendEmail(parent.email, email.subject, email.html)
        log.info("Receipt email sent to {} for invoice {}", maskEmail(parent.email), invoice.id)
    }

    /**
     * Receipt email variant that carries the generated PDF receipt as an attachment. Uses the same
     * payment-receipt template as [sendReceiptEmail], but routes through the raw MIME path so the
     * [pdf] is attached. [receiptNumber] is used only to name the attachment file (e.g.
     * "Recibo_2025_3081.pdf"). Suppressed when email is disabled.
     */
    fun sendReceiptEmailWithPdf(invoice: Invoice, parent: Parent, pdf: ByteArray, receiptNumber: String) {
        if (!enabled) {
            log.debug("Email disabled, skipping receipt email (with PDF) for invoice {}", invoice.id)
            return
        }

        val email = renderInvoiceEmail(TEMPLATE_PAYMENT_RECEIPT, invoice, parent, null) ?: return
        val fileName = "Recibo_${receiptNumber.replace('/', '_')}.pdf"

        sendEmailWithAttachment(parent.email, email.subject, email.html, pdf, fileName)
        log.info("Receipt email with PDF sent to {} for invoice {}", maskEmail(parent.email), invoice.id)
    }

    /** Renders one of the invoice templates; [notice] is null for the emails that carry no payment data. */
    private fun renderInvoiceEmail(template: String, invoice: Invoice, parent: Parent, notice: PaymentNotice?) =
        emailRenderer.render(
            template,
            mapOf(
                "parentName" to parent.name,
                "month" to formatMonth(invoice.referenceMonth),
                "feriasEdition" to invoice.feriasEditionName(),
                "netAmount" to invoice.netAmount.toPlainString(),
                "creditApplied" to invoice.creditApplied.takeIf { it.signum() != 0 }?.toPlainString(),
                "lineItems" to invoice.lineItems,
                "payLink" to notice?.instruments?.payUrl,
                "ownPage" to (notice?.instruments?.pageUrl != null),
                "dueDate" to invoice.dueDate?.format(DATE_PT),
                "noteNumber" to notice?.noteNumber,
            ) + multibancoVariables(notice?.instruments?.multibanco),
        )

    private fun multibancoVariables(multibanco: IfthenpayTransaction?): Map<String, String?> =
        if (multibanco == null) {
            emptyMap()
        } else {
            mapOf(
                "mbEntity" to multibanco.entity,
                "mbReference" to PaymentDisplay.reference(multibanco.reference),
                "mbValidUntil" to PaymentDisplay.lastPayableDate(multibanco)?.format(DATE_PT),
            )
        }

    /** Sends [email] with the Nota de Pagamento attached when there is one, or plain when there is not. */
    private fun sendWithNote(to: String, email: RenderedEmail, notice: PaymentNotice) {
        val pdf = notice.pdf
        if (pdf == null) {
            sendEmail(to, email.subject, email.html)
        } else {
            val fileName = "Nota_de_Pagamento_${notice.noteNumber.orEmpty().replace('/', '_')}.pdf"
            sendEmailWithAttachment(to, email.subject, email.html, pdf, fileName)
        }
    }

    fun sendBirthdayEmail(athlete: Athlete, birthday: LocalDate = BusinessTime.today()) {
        if (!enabled) {
            log.debug("Email disabled, skipping birthday email for athlete {}", athlete.id)
            return
        }

        val email = emailRenderer.render(
            TEMPLATE_BIRTHDAY_CONGRATULATIONS,
            mapOf(
                "parentName" to athlete.parent.name,
                "athleteName" to athlete.name,
                "athleteAge" to Period.between(athlete.birthDate, birthday).years,
            ),
        ) ?: return

        sendEmail(athlete.parent.email, email.subject, email.html)
        log.info("Birthday email sent to {} for athlete {}", maskEmail(athlete.parent.email), athlete.id)
    }

    /**
     * Asks the athlete's parent for a photo of the new CC, to be sent (or replied) to the contact
     * address. Returns true if dispatched, false when email is disabled or the template failed.
     */
    fun sendCcRenewalRequest(athlete: Athlete, today: LocalDate = BusinessTime.today()): Boolean {
        val validity = athlete.ccValidity
        if (!enabled || validity == null) {
            log.debug("Email disabled or no CC validity, skipping CC renewal request for athlete {}", athlete.id)
            return false
        }

        val email = emailRenderer.render(
            TEMPLATE_CC_RENEWAL_REQUEST,
            mapOf(
                "parentName" to athlete.parent.name,
                "athleteName" to athlete.name,
                "documentName" to athlete.idDocumentType.label,
                "ccValidity" to validity.format(DATE_PT),
                "expired" to validity.isBefore(today),
                "contactEmail" to contactRecipient,
            ),
        ) ?: return false

        sendEmail(athlete.parent.email, email.subject, email.html, replyTo = contactRecipient)
        log.info("CC renewal request sent to {} for athlete {}", maskEmail(athlete.parent.email), athlete.id)
        return true
    }

    fun sendEnrollmentConfirmation(parent: Parent, athleteName: String, activities: List<String>, season: String) {
        if (!enabled) {
            log.debug("Email disabled, skipping enrollment confirmation for {}", parent.email)
            return
        }

        val email = emailRenderer.render(
            TEMPLATE_ENROLLMENT_CONFIRMATION,
            mapOf(
                "parentName" to parent.name,
                "athleteName" to athleteName,
                "activities" to activities,
                "season" to season,
            ),
        ) ?: return

        sendEmail(parent.email, email.subject, email.html)
        log.info("Enrollment confirmation email sent to {}", maskEmail(parent.email))
    }

    /**
     * Confirms an enrollment where some activities are confirmed and the rest are on the waiting
     * list, with the position of each waitlisted one in its label.
     */
    fun sendEnrollmentWithWaitlist(
        parent: Parent,
        athleteName: String,
        confirmed: List<String>,
        waitlisted: List<String>,
        season: String,
    ) {
        if (!enabled) {
            log.debug("Email disabled, skipping enrollment confirmation for {}", parent.email)
            return
        }
        val email = emailRenderer.render(
            TEMPLATE_ENROLLMENT_CONFIRMATION,
            mapOf(
                "parentName" to parent.name,
                "athleteName" to athleteName,
                "activities" to confirmed,
                "waitlisted" to waitlisted,
                "season" to season,
            ),
        ) ?: return

        sendEmail(parent.email, email.subject, email.html)
        log.info("Enrollment confirmation (with waiting list) email sent to {}", maskEmail(parent.email))
    }

    /** Tells a parent whose child is on the waiting list for every activity chosen that nothing is confirmed yet. */
    fun sendWaitlistReceived(parent: Parent, athleteName: String, waitlisted: List<String>, season: String) {
        if (!enabled) {
            log.debug("Email disabled, skipping waitlist notice for {}", parent.email)
            return
        }
        val email = emailRenderer.render(
            TEMPLATE_WAITLIST_RECEIVED,
            mapOf(
                "parentName" to parent.name,
                "athleteName" to athleteName,
                "waitlisted" to waitlisted,
                "season" to season,
            ),
        ) ?: return

        sendEmail(parent.email, email.subject, email.html)
        log.info("Waitlist notice email sent to {}", maskEmail(parent.email))
    }

    /**
     * Notifies a parent of a change to their child's enrollments: activities added and/or removed,
     * and the invoices the change cancelled, in a single summary. Suppressed when all are empty
     * (no enrollment change to report).
     */
    fun sendEnrollmentChanges(
        parent: Parent,
        athleteName: String,
        added: List<String>,
        removed: List<String>,
        season: String,
        cancelledInvoices: List<CancelledInvoice> = emptyList(),
    ) {
        if (added.isEmpty() && removed.isEmpty() && cancelledInvoices.isEmpty()) {
            log.debug("No enrollment changes for {}, skipping changes email", parent.email)
            return
        }
        if (!enabled) {
            log.debug("Email disabled, skipping enrollment changes for {}", parent.email)
            return
        }

        val email = emailRenderer.render(
            TEMPLATE_ENROLLMENT_CHANGES,
            mapOf(
                "parentName" to parent.name,
                "athleteName" to athleteName,
                "added" to added,
                "removed" to removed,
                "season" to season,
                "cancelledMonths" to cancelledInvoices.map { it.referenceMonth }.sorted().map(::formatMonth),
                "creditRestored" to cancelledInvoices.sumOf { it.creditApplied }
                    .takeIf { it.signum() != 0 }?.toPlainString(),
            ),
        ) ?: return

        sendEmail(parent.email, email.subject, email.html)
        log.info("Enrollment changes email sent to {}", maskEmail(parent.email))
    }

    /** Tells a parent they became ([isNewGuardian]) or stopped being the athlete's guardian. */
    /**
     * Tells a parent how their request to change the sign-in email ended: once applied, both the new
     * address and the old one hear it (the old one so a change nobody asked for is noticed);
     * a rejection goes to the current address with the reason.
     */
    fun sendEmailChangeResult(
        to: String,
        parentName: String,
        newEmail: String,
        applied: Boolean,
        toNewAddress: Boolean,
        reason: String?,
    ) {
        if (!enabled) {
            log.debug("Email disabled, skipping email change result for {}", maskEmail(to))
            return
        }
        val email = emailRenderer.render(
            TEMPLATE_EMAIL_CHANGE_RESULT,
            mapOf(
                "parentName" to parentName,
                "newEmail" to newEmail,
                "applied" to applied,
                "toNewAddress" to toNewAddress,
                "reason" to reason,
            ),
        ) ?: return
        sendEmail(to, email.subject, email.html)
        log.info("Email change result sent to {}", maskEmail(to))
    }

    /** Tells a new co-guardian they can follow [athleteName] in the portal: the only email a co-guardian gets. */
    fun sendCoGuardianAdded(parent: Parent, athleteName: String) {
        if (!enabled) {
            log.debug("Email disabled, skipping co-guardian access for {}", maskEmail(parent.email))
            return
        }
        val email = emailRenderer.render(
            TEMPLATE_CO_GUARDIAN_ADDED,
            mapOf("parentName" to parent.name, "athleteName" to athleteName),
        ) ?: return
        sendEmail(parent.email, email.subject, email.html)
        log.info("Co-guardian access email sent to {}", maskEmail(parent.email))
    }

    /**
     * Notifies a parent that a spot opened in an activity and their child was promoted from the
     * waiting list to a confirmed enrollment.
     */
    fun sendWaitlistOpening(parent: Parent, athleteName: String, activity: String, season: String) {
        if (!enabled) {
            log.debug("Email disabled, skipping waitlist opening for {}", parent.email)
            return
        }

        val email = renderWaitlistOpening(parent.name, athleteName, activity, season) ?: return

        sendEmail(parent.email, email.subject, email.html)
        log.info("Waitlist opening email sent to {}", maskEmail(parent.email))
    }

    private fun renderWaitlistOpening(parentName: String, athleteName: String, activity: String, season: String?) =
        emailRenderer.render(
            TEMPLATE_WAITLIST_OPENING,
            mapOf(
                "parentName" to parentName,
                "athleteName" to athleteName,
                "activity" to activity,
                "season" to season,
            ),
        )

    private val coloniasDate = java.time.format.DateTimeFormatter.ofPattern("dd/MM/yyyy")
    private val coloniasMonth =
        java.time.format.DateTimeFormatter.ofPattern("MMMM 'de' yyyy", java.util.Locale.of("pt", "PT"))

    /** One email per change to a Colónias place: booked, waiting, given a place, or cancelled. */
    @Suppress("LongParameterList")
    fun sendColoniasPlace(
        email: String,
        parentName: String,
        change: ColoniasChange,
        childName: String,
        editionName: String,
        startDate: java.time.LocalDate,
        endDate: java.time.LocalDate,
        amount: java.math.BigDecimal,
        billingMonth: String,
        refund: java.math.BigDecimal? = null,
    ) {
        if (!enabled) {
            log.debug("Email disabled, skipping Colónias {} email for {}", change, maskEmail(email))
            return
        }
        val dates = "${startDate.format(coloniasDate)} a ${endDate.format(coloniasDate)}"
        val month = java.time.YearMonth.parse(billingMonth).format(coloniasMonth)
        val rendered = emailRenderer.render(
            TEMPLATE_COLONIAS_PLACE,
            mapOf(
                "parentName" to parentName,
                "change" to change.name,
                "childName" to childName,
                "editionName" to editionName,
                "dates" to dates,
                "amount" to FeriasNotifier.money(amount),
                "billingMonth" to month,
                "refund" to refund?.takeIf { it.signum() > 0 }?.let(FeriasNotifier::money),
            ),
        ) ?: return
        sendEmail(email, rendered.subject, rendered.html)
        log.info("Colónias {} email sent to {}", change, maskEmail(email))
    }

    /**
     * The one email a family gets about a change to its Férias bookings: what each child is booked
     * for, then how to pay, what will be refunded or that there is nothing to pay. [attachment]'s
     * payment note goes with it when there is a single invoice to pay.
     */
    @Suppress("LongParameterList")
    fun sendFeriasBooking(
        email: String,
        parentName: String,
        change: FeriasChange,
        editionName: String,
        children: List<FeriasEmailChild>,
        payments: List<FeriasEmailPayment>,
        refund: String?,
        attachment: PaymentNotice?,
        /** Billing failed: the payment details come in a later email, so never "nothing to pay". */
        paymentToFollow: Boolean = false,
    ) {
        if (!enabled) {
            log.debug("Email disabled, skipping Férias {} email for {}", change, maskEmail(email))
            return
        }
        val rendered = emailRenderer.render(
            TEMPLATE_FERIAS_BOOKING,
            mapOf(
                "parentName" to parentName,
                "change" to change.name,
                "editionName" to editionName,
                "children" to children,
                "payments" to payments,
                "refund" to refund,
                "paymentToFollow" to paymentToFollow,
            ),
        ) ?: return
        if (attachment != null) {
            sendWithNote(email, rendered, attachment)
        } else {
            sendEmail(email, rendered.subject, rendered.html)
        }
        log.info("Férias {} email sent to {}", change, maskEmail(email))
    }

    fun sendEquipmentConfirmation(parent: Parent, athleteName: String, lines: EquipmentEmailLines) {
        if (!enabled) {
            log.debug("Email disabled, skipping equipment confirmation for {}", parent.email)
            return
        }

        val email = emailRenderer.render(
            TEMPLATE_EQUIPMENT_CONFIRMATION,
            mapOf(
                "parentName" to parent.name,
                "athleteName" to athleteName,
                "kits" to lines.kits,
                "extras" to lines.extras,
            ),
        ) ?: return

        sendEmail(parent.email, email.subject, email.html)
        log.info("Equipment confirmation email sent to {}", maskEmail(parent.email))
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

        val rendered = emailRenderer.render(
            TEMPLATE_OTP_VERIFICATION,
            mapOf("code" to code, "ttlMinutes" to ttlMinutes),
        ) ?: return

        sendEmail(email, rendered.subject, rendered.html)
        log.info("OTP verification email sent to {}", maskEmail(email))
    }

    /**
     * Notifies a recipient (a parent or a coach) that their equipment order is ready for pickup at
     * HQ. Returns true if the email was actually dispatched; false when email is disabled or the
     * template failed to render. The caller is responsible for recording the send on the order.
     */
    fun sendEquipmentPickupReady(
        recipientEmail: String,
        recipientName: String,
        lines: EquipmentEmailLines,
    ): Boolean {
        if (!enabled) {
            log.debug("Email disabled, skipping equipment pickup email for {}", recipientEmail)
            return false
        }

        val email = emailRenderer.render(
            TEMPLATE_EQUIPMENT_PICKUP_READY,
            mapOf("recipientName" to recipientName, "kits" to lines.kits, "extras" to lines.extras),
        ) ?: return false

        sendEmail(recipientEmail, email.subject, email.html)
        log.info("Equipment pickup email sent to {}", maskEmail(recipientEmail))
        return true
    }

    /** The same pick-up email, for a Loja order; false when it was not dispatched. */
    fun sendShopOrderPickupReady(order: ShopOrder, lines: List<OrderItem>): Boolean = sendToBuyer(
        TEMPLATE_EQUIPMENT_PICKUP_READY,
        order,
        mapOf("recipientName" to order.buyerName, "extras" to EquipmentEmailLines.ofItems(lines).extras),
    )

    /** The Multibanco reference of a Loja order, so closing the page doesn't lose it. */
    fun sendShopOrderReference(order: ShopOrder, multibanco: IfthenpayTransaction): Boolean =
        sendToBuyer(TEMPLATE_SHOP_ORDER_REFERENCE, order, multibancoVariables(multibanco))

    /** The Loja order is paid and confirmed. */
    fun sendShopOrderPaid(order: ShopOrder): Boolean = sendToBuyer(TEMPLATE_SHOP_ORDER_PAID, order, emptyMap())

    /** The club cancelled the Loja order; [owed] is what the buyer gets back, zero when it was never paid. */
    fun sendShopOrderCancelled(order: ShopOrder, owed: BigDecimal): Boolean = sendToBuyer(
        TEMPLATE_SHOP_ORDER_CANCELLED,
        order,
        mapOf("owed" to owed.takeIf { it.signum() > 0 }?.let(FeriasNotifier::money)),
    )

    /** A payment that the Loja order could not take will be given back. */
    fun sendShopPaymentOwedBack(order: ShopOrder, amount: BigDecimal, reason: String): Boolean = sendToBuyer(
        TEMPLATE_SHOP_PAYMENT_OWED_BACK,
        order,
        mapOf("owed" to FeriasNotifier.money(amount), "reason" to reason),
    )

    private fun sendToBuyer(template: String, order: ShopOrder, variables: Map<String, Any?>): Boolean {
        val to = order.buyerEmail
        if (!enabled || to == null) {
            log.debug("Email disabled or no address, skipping {} for Loja order {}", template, order.orderNumber)
            return false
        }
        val common = mapOf(
            "buyerName" to EmailRenderer.firstAndLastName(order.buyerName.orEmpty()),
            "orderNumber" to order.orderNumber,
            "orderPath" to "/loja/encomenda/${order.accessToken}",
            "extras" to EquipmentEmailLines.ofItems(order.items).extras,
            "total" to FeriasNotifier.money(order.totalAmount),
            "contactEmail" to contactRecipient,
        )
        val email = emailRenderer.render(template, common + variables) ?: return false
        sendEmail(to, email.subject, email.html, replyTo = contactRecipient)
        log.info("Email {} sent to {} for Loja order {}", template, maskEmail(to), order.orderNumber)
        return true
    }

    /** Where the bell's notifications are emailed, or null when this environment sends no email. */
    fun notificationAddress(): String? = notificationRecipient.takeIf { enabled }

    /**
     * Tells the club's notification address about new items in the bell, grouped by kind, each
     * with a link to the admin page that settles it. Returns true if dispatched.
     */
    fun sendAdminNotifications(
        fresh: Map<pt.adcca.model.AdminNotificationKind, List<pt.adcca.service.notifications.NotificationLine>>,
    ): Boolean {
        if (!enabled || fresh.isEmpty()) {
            log.debug("Email disabled or nothing new, skipping admin notification email")
            return false
        }
        val email = emailRenderer.render(
            TEMPLATE_ADMIN_NOTIFICATIONS,
            mapOf(
                "total" to fresh.values.sumOf { it.size },
                "sections" to fresh.entries
                    .sortedBy { it.key.ordinal }
                    .map { (kind, lines) -> mapOf("title" to kind.label, "lines" to lines) },
            ),
        ) ?: return false

        sendEmail(notificationRecipient, email.subject, email.html)
        return true
    }

    private fun sendEmail(to: String, subject: String, htmlBody: String, replyTo: String? = null) {
        val message = Message.builder()
            .subject(Content.builder().data(subject).charset("UTF-8").build())
            .body(Body.builder().html(Content.builder().data(htmlBody).charset("UTF-8").build()).build())
            .build()

        val request = SendEmailRequest.builder()
            .fromEmailAddress(senderEmail)
            .destination(Destination.builder().toAddresses(to).build())
            .content(EmailContent.builder().simple(message).build())
            .apply { if (replyTo != null) replyToAddresses(replyTo) }
            .build()

        afterCommit {
            try {
                sesClient.sendEmail(request)
            } catch (@Suppress("TooGenericExceptionCaught") e: Exception) {
                log.error("{} Failed to send email to {}: {}", SEND_FAILED_MARKER, maskEmail(to), e.message, e)
            }
        }
    }

    /**
     * Runs [send] once the current read-write transaction commits, and never if it rolls back, so
     * a parent is not told about an enrollment, payment or cancellation that was undone. Outside a
     * transaction, or in a read-only one, it runs immediately.
     */
    private fun afterCommit(send: () -> Unit) {
        val deferrable = TransactionSynchronizationManager.isSynchronizationActive() &&
            !TransactionSynchronizationManager.isCurrentTransactionReadOnly()
        if (!deferrable) {
            send()
            return
        }
        TransactionSynchronizationManager.registerSynchronization(
            object : TransactionSynchronization {
                // Handed to its own thread: the transaction's connection is still held here.
                override fun afterCommit() = sender.execute(send)
            },
        )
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
        afterCommit {
            try {
                val mimeBytes = buildMimeMessage(
                    to,
                    subject,
                    htmlBody,
                    attachment,
                    attachmentName,
                    attachmentContentType,
                )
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
                log.error(
                    "{} Failed to send email with attachment to {}: {}",
                    SEND_FAILED_MARKER,
                    maskEmail(to),
                    e.message,
                    e,
                )
            }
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
        /**
         * Stable token in send-failure log lines. Failures are swallowed so a mail outage never breaks
         * the business operation, so the CloudWatch metric filter on this marker is how they surface.
         */
        const val SEND_FAILED_MARKER = "EMAIL_SEND_FAILED"

        // Template file names under classpath:templates/email/ (see EmailRenderer).
        const val TEMPLATE_CONTACT_FORM = "contact-form"
        const val TEMPLATE_PAYMENT_NOTIFICATION = "payment-notification"
        const val TEMPLATE_PAYMENT_RECEIPT = "payment-receipt"
        const val TEMPLATE_PAYMENT_REMINDER = "payment-reminder"
        const val TEMPLATE_INVOICE_CANCELLED = "invoice-cancelled"
        const val TEMPLATE_INVOICES_CANCELLED = "invoices-cancelled"
        const val TEMPLATE_PAYMENT_CREDITED = "payment-credited"
        const val TEMPLATE_PAYMENT_CREDITED_CLUB = "payment-credited-club"
        const val TEMPLATE_ENROLLMENT_CONFIRMATION = "enrollment-confirmation"
        const val TEMPLATE_ENROLLMENT_CHANGES = "enrollment-changes"
        const val TEMPLATE_COLONIAS_PLACE = "colonias-place"
        const val TEMPLATE_FERIAS_BOOKING = "ferias-booking"
        const val TEMPLATE_EQUIPMENT_CONFIRMATION = "equipment-confirmation"
        const val TEMPLATE_EQUIPMENT_PICKUP_READY = "equipment-pickup-ready"
        const val TEMPLATE_SHOP_ORDER_REFERENCE = "shop-order-reference"
        const val TEMPLATE_SHOP_ORDER_PAID = "shop-order-paid"
        const val TEMPLATE_SHOP_ORDER_CANCELLED = "shop-order-cancelled"
        const val TEMPLATE_SHOP_PAYMENT_OWED_BACK = "shop-payment-owed-back"
        const val TEMPLATE_OTP_VERIFICATION = "otp-verification"
        const val TEMPLATE_BIRTHDAY_CONGRATULATIONS = "birthday-congratulations"
        const val TEMPLATE_WAITLIST_OPENING = "waitlist-opening"
        const val TEMPLATE_EMAIL_CHANGE_RESULT = "email-change-result"
        const val TEMPLATE_CO_GUARDIAN_ADDED = "co-guardian-added"
        const val TEMPLATE_WAITLIST_RECEIVED = "waitlist-received"
        const val TEMPLATE_CC_RENEWAL_REQUEST = "cc-renewal-request"
        const val TEMPLATE_ADMIN_NOTIFICATIONS = "admin-notifications"

        private val DATE_PT: java.time.format.DateTimeFormatter =
            java.time.format.DateTimeFormatter.ofPattern("dd/MM/yyyy")
        const val MIME_TYPE_PDF = "application/pdf"
    }
}

/** What a parent is told about one cancelled invoice, taken while the invoice is still at hand. */
data class CancelledInvoice(val referenceMonth: String, val creditApplied: BigDecimal) {
    companion object {
        fun of(invoice: Invoice) = CancelledInvoice(invoice.referenceMonth, invoice.creditApplied)
    }
}
