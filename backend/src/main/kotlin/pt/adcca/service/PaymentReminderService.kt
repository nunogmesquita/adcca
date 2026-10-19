package pt.adcca.service

import java.time.Instant
import java.time.LocalDate
import java.util.UUID
import org.slf4j.LoggerFactory
import org.springframework.beans.factory.annotation.Value
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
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
    private val emailService: EmailService,
    private val paymentInstrumentService: PaymentInstrumentService,
    private val settingsService: SettingsService,
) {

    private val log = LoggerFactory.getLogger(PaymentReminderService::class.java)

    /** Delay between consecutive bulk sends to stay within the SES send rate. Field-injected so tests default to 0. */
    @Value($$"${app.email.bulk-throttle-millis:200}")
    private var sendThrottleMillis: Long = 0

    /** Statuses considered unpaid-and-reminder-eligible. */
    private val reminderStatuses = listOf(InvoiceStatus.SENT, InvoiceStatus.OVERDUE)

    /** Sends reminders for every currently unpaid (SENT / OVERDUE) invoice. */
    @Transactional
    fun sendRemindersForAllUnpaid(): ReminderResult =
        send(invoiceRepository.findByStatusIn(reminderStatuses))

    /**
     * The daily sweep. Marks SENT invoices whose due date has passed as OVERDUE, then reminds every
     * OVERDUE invoice that has not been reminded yet or was last reminded at least
     * `paymentReminderIntervalDays` ago. So a parent hears about it the day it goes overdue, and then
     * every interval until it is paid.
     */
    @Transactional
    fun runDailySweep(today: LocalDate): ReminderResult {
        val overdue = invoiceRepository.findByStatusAndDueDateBefore(InvoiceStatus.SENT, today)
        overdue.forEach {
            it.status = InvoiceStatus.OVERDUE
            invoiceRepository.save(it)
        }
        if (overdue.isNotEmpty()) log.info("Marked {} invoices as OVERDUE", overdue.size)

        val interval = settingsService.getSettings().paymentReminderIntervalDays.toLong()
        return send(invoiceRepository.findByStatus(InvoiceStatus.OVERDUE).filter { reminderDue(it, today, interval) })
    }

    private fun reminderDue(invoice: Invoice, today: LocalDate, intervalDays: Long): Boolean {
        val last = invoice.lastReminderAt ?: return true
        return !last.atZone(BusinessTime.ZONE_ID).toLocalDate().plusDays(intervalDays).isAfter(today)
    }

    /**
     * Sends a reminder for a single invoice, identified by [invoiceId]. Throws if the invoice does
     * not exist. Invoices that are not in a reminder-eligible status are counted as skipped.
     */
    @Transactional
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
                // A reminder reuses the live instruments; new ones only if they expired or the amount changed.
                paymentInstrumentService.ensureLivePair(invoice)
                if (emailService.sendPaymentReminder(invoice, invoice.parent)) {
                    invoice.lastReminderAt = Instant.now()
                    invoiceRepository.save(invoice)
                    sent++
                } else {
                    skipped++
                }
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
