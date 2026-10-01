package pt.adcca.service

import org.slf4j.LoggerFactory
import org.springframework.beans.factory.annotation.Value
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Invoice
import pt.adcca.model.InvoiceStatus
import pt.adcca.repository.InvoiceRepository
import java.util.UUID

/** Outcome of a payment-reminder run: how many emails were sent, skipped (disabled/no template), or failed. */
data class ReminderResult(
    val sent: Int,
    val skipped: Int,
    val failed: Int,
)

/**
 * Sends payment reminders for unpaid (SENT / OVERDUE) invoices. Shared by the scheduled
 * [PaymentReminderScheduler] and the manual admin triggers so the automated and on-demand paths
 * behave identically. Sends are throttled to stay within the SES send rate, mirroring the bulk
 * pattern in [EquipmentOrderService].
 */
@Service
class PaymentReminderService(
    private val invoiceRepository: InvoiceRepository,
    private val emailService: EmailService,
) {

    private val log = LoggerFactory.getLogger(PaymentReminderService::class.java)

    /** Delay between consecutive bulk sends to stay within the SES send rate. Field-injected so tests default to 0. */
    @Value($$"${app.email.bulk-throttle-millis:200}")
    private var sendThrottleMillis: Long = 0

    /** Statuses considered unpaid-and-reminder-eligible. */
    private val reminderStatuses = listOf(InvoiceStatus.SENT, InvoiceStatus.OVERDUE)

    /** Sends reminders for every currently unpaid (SENT / OVERDUE) invoice. */
    @Transactional(readOnly = true)
    fun sendRemindersForAllUnpaid(): ReminderResult =
        send(invoiceRepository.findByStatusIn(reminderStatuses))

    /**
     * Sends a reminder for a single invoice, identified by [invoiceId]. Throws if the invoice does
     * not exist. Invoices that are not in a reminder-eligible status are counted as skipped.
     */
    @Transactional(readOnly = true)
    fun sendReminderForInvoice(invoiceId: UUID): ReminderResult {
        val invoice = invoiceRepository.findById(invoiceId)
            .orElseThrow { NotFoundException(Messages.INVOICE_NOT_FOUND.format(invoiceId)) }
        return send(listOf(invoice))
    }

    private fun send(invoices: List<Invoice>): ReminderResult {
        var sent = 0
        var skipped = 0
        var failed = 0
        var first = true

        for (invoice in invoices) {
            if (invoice.status !in reminderStatuses) {
                skipped++
                continue
            }
            if (!first) throttle()
            first = false
            try {
                if (emailService.sendPaymentReminder(invoice, invoice.parent)) sent++ else skipped++
            } catch (@Suppress("TooGenericExceptionCaught") e: RuntimeException) {
                log.error("Failed to send payment reminder for invoice {}: {}", invoice.id, e.message, e)
                failed++
            }
        }

        log.info("Payment reminders: sent={}, skipped={}, failed={}", sent, skipped, failed)
        return ReminderResult(sent = sent, skipped = skipped, failed = failed)
    }

    private fun throttle() {
        if (sendThrottleMillis > 0) {
            try {
                Thread.sleep(sendThrottleMillis)
            } catch (e: InterruptedException) {
                Thread.currentThread().interrupt()
                log.warn("Reminder throttle interrupted: {}", e.message)
            }
        }
    }
}
