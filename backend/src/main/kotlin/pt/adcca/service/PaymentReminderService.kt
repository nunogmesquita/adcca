package pt.adcca.service

import java.time.Clock
import java.time.LocalDate
import java.util.UUID
import org.slf4j.LoggerFactory
import org.springframework.beans.factory.annotation.Value
import org.springframework.stereotype.Service
import org.springframework.transaction.support.TransactionOperations
import pt.adcca.config.BusinessTime
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Invoice
import pt.adcca.model.InvoiceStatus
import pt.adcca.repository.InvoiceRepository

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
    private val paymentNoticeService: PaymentNoticeService,
    private val settingsService: SettingsService,
    private val transactions: TransactionOperations,
    private val clock: Clock,
) {

    private val log = LoggerFactory.getLogger(PaymentReminderService::class.java)

    /** Delay between consecutive bulk sends to stay within the SES send rate. Field-injected so tests default to 0. */
    @Value($$"${app.email.bulk-throttle-millis:200}")
    private var sendThrottleMillis: Long = 0

    /** Statuses considered unpaid-and-reminder-eligible. */
    private val reminderStatuses = listOf(InvoiceStatus.SENT, InvoiceStatus.OVERDUE)

    /** Sends reminders for every currently unpaid (SENT / OVERDUE) invoice. */
    fun sendRemindersForAllUnpaid(): ReminderResult =
        send(invoiceRepository.findByStatusIn(reminderStatuses).mapNotNull { it.id })

    /**
     * The daily sweep. Marks SENT invoices whose due date has passed as OVERDUE, then reminds every
     * OVERDUE invoice that has not been reminded yet or was last reminded at least
     * `paymentReminderIntervalDays` ago. So a parent hears about it the day it goes overdue, and then
     * every interval until it is paid.
     *
     * Each invoice is handled in its own short transaction: a payment landing on one invoice while
     * the sweep runs fails only that invoice, its email leaves as soon as it commits (so the
     * throttle spaces the sends), and no row stays locked while ifthenpay is called for the others.
     */
    fun runDailySweep(today: LocalDate): ReminderResult {
        val pastDue = invoiceRepository.findByStatusAndDueDateBefore(InvoiceStatus.SENT, today).mapNotNull { it.id }
        val marked = pastDue.count { id -> markOverdue(id) }
        if (marked > 0) log.info("Marked {} invoices as OVERDUE", marked)

        val interval = settingsService.getSettings().paymentReminderIntervalDays.toLong()
        val due = invoiceRepository.findByStatus(InvoiceStatus.OVERDUE).filter { reminderDue(it, today, interval) }
        return send(due.mapNotNull { it.id })
    }

    private fun markOverdue(id: UUID): Boolean = try {
        transactions.execute {
            val invoice = invoiceRepository.findById(id).orElse(null)
            if (invoice?.status == InvoiceStatus.SENT) {
                invoice.status = InvoiceStatus.OVERDUE
                invoiceRepository.save(invoice)
                true
            } else {
                false
            }
        } == true
    } catch (@Suppress("TooGenericExceptionCaught") e: RuntimeException) {
        log.error("Failed to mark invoice {} overdue: {}", id, e.message, e)
        false
    }

    private fun reminderDue(invoice: Invoice, today: LocalDate, intervalDays: Long): Boolean {
        val last = invoice.lastReminderAt ?: return true
        return !last.atZone(BusinessTime.ZONE_ID).toLocalDate().plusDays(intervalDays).isAfter(today)
    }

    /**
     * Sends a reminder for a single invoice, identified by [invoiceId]. Throws if the invoice does
     * not exist. Invoices that are not in a reminder-eligible status are counted as skipped.
     */
    fun sendReminderForInvoice(invoiceId: UUID): ReminderResult {
        val exists = invoiceRepository.existsById(invoiceId)
        if (!exists) throw NotFoundException(Messages.INVOICE_NOT_FOUND.format(invoiceId))
        return send(listOf(invoiceId))
    }

    private enum class Outcome { SENT, SKIPPED }

    private fun send(invoiceIds: List<UUID>): ReminderResult {
        var sent = 0
        var skipped = 0
        var failed = 0

        invoiceIds.forEachIndexed { index, id ->
            if (index > 0) throttle()
            try {
                when (transactions.execute { remindOne(id) }) {
                    Outcome.SENT -> sent++
                    else -> skipped++
                }
            } catch (@Suppress("TooGenericExceptionCaught") e: RuntimeException) {
                log.error("Failed to send payment reminder for invoice {}: {}", id, e.message, e)
                failed++
            }
        }

        log.info("Payment reminders: sent={}, skipped={}, failed={}", sent, skipped, failed)
        return ReminderResult(sent = sent, skipped = skipped, failed = failed)
    }

    /** Re-reads the invoice in this transaction, so one paid meanwhile is skipped, not reminded. */
    private fun remindOne(id: UUID): Outcome {
        val invoice = invoiceRepository.findById(id).orElse(null)
        if (invoice == null || invoice.status !in reminderStatuses) return Outcome.SKIPPED
        // The reminder reuses the live instruments; new ones only if they expired or the amount changed.
        if (!paymentNoticeService.sendReminder(invoice)) return Outcome.SKIPPED
        invoice.lastReminderAt = clock.instant()
        invoiceRepository.save(invoice)
        return Outcome.SENT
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
