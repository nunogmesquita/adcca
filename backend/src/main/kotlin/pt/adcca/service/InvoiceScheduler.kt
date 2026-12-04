package pt.adcca.service

import java.time.Clock
import java.time.LocalDate
import java.time.YearMonth
import java.time.format.DateTimeFormatter
import net.javacrumbs.shedlock.spring.annotation.SchedulerLock
import org.slf4j.LoggerFactory
import org.springframework.scheduling.annotation.Scheduled
import org.springframework.stereotype.Component
import pt.adcca.config.BusinessTime
import pt.adcca.model.InvoiceStatus
import pt.adcca.repository.InvoiceRepository
import pt.adcca.repository.ParentRepository

/**
 * Daily scheduled job for the month's regular invoices:
 * 1. On the configured payment day, generates the invoice of every parent with something to bill
 * 2. Issues the Multibanco reference and MB WAY link for each invoice
 * 3. Sends the payment email via SES
 *
 * On every later day of the month it heals what the payment-day run missed (the container was down
 * at 08:00, or one parent failed): parents still without a live regular invoice get one, and
 * invoices left in DRAFT by a failed delivery are delivered. Every day it also sends club catch-up
 * invoices whose delivery failed. Admins can run the same pass by hand.
 *
 * Invoices go OVERDUE, and get reminders, from [PaymentReminderScheduler] once their due date passes.
 */
@Component
class InvoiceScheduler(
    private val settingsService: SettingsService,
    private val parentRepository: ParentRepository,
    private val invoiceRepository: InvoiceRepository,
    private val invoiceGenerationService: InvoiceGenerationService,
    private val invoiceDeliveryService: InvoiceDeliveryService,
    private val clock: Clock,
) {

    private val log = LoggerFactory.getLogger(InvoiceScheduler::class.java)

    @Scheduled(cron = "0 0 8 * * *", zone = BusinessTime.ZONE)
    @SchedulerLock(name = "invoiceGeneration", lockAtLeastFor = "5m", lockAtMostFor = "30m")
    fun run() {
        runForDate(LocalDate.now(clock))
        // Logged on every daily run, not only on payment day, so a CloudWatch alarm on its absence
        // catches a job that never ran (container down at 08:00, scheduler thread dead).
        log.info(RUN_COMPLETED_MARKER)
    }

    /** What one pass generated and delivered; null when [today] is before the month's payment day. */
    fun runForDate(today: LocalDate): BatchResult? {
        deliverUnsentCatchUps()
        val settings = settingsService.getSettings()
        if (today.dayOfMonth < settings.paymentDayOfMonth) {
            log.debug("Today ({}) is before payment day ({}), skipping", today.dayOfMonth, settings.paymentDayOfMonth)
            return null
        }

        val referenceMonth = YearMonth.from(today).format(DateTimeFormatter.ofPattern("yyyy-MM"))
        log.info("Invoice generation started for {}", referenceMonth)
        val result = generateAndSendInvoices(referenceMonth)
        log.info("Invoice generation completed for {}", referenceMonth)
        return result
    }

    private fun generateAndSendInvoices(referenceMonth: String): BatchResult {
        var generated = 0
        var errors = 0

        for (parent in parentRepository.findAll()) {
            try {
                if (!deliverMonthInvoice(parent.id!!, referenceMonth)) continue
                generated++
            } catch (@Suppress("TooGenericExceptionCaught") e: RuntimeException) {
                log.error("Error generating invoice for parent {}: {}", parent.id, e.message, e)
                errors++
            }
        }

        log.info("Invoices generated: {}, errors: {}", generated, errors)
        return BatchResult(referenceMonth, generated, errors)
    }

    /**
     * Sends the month's invoice still to send: a new one, or a DRAFT whose delivery failed. False
     * when there is nothing to send. A DRAFT is re-read in the delivery's transaction: its parent is
     * a lazy reference the payment email must load.
     */
    private fun deliverMonthInvoice(parentId: java.util.UUID, referenceMonth: String): Boolean {
        val existing = invoiceRepository.findLiveRegular(parentId, referenceMonth)
        when {
            existing == null -> {
                val invoice = invoiceGenerationService.generateForParent(parentId, referenceMonth) ?: return false
                invoiceDeliveryService.deliver(invoice)
            }
            existing.status == InvoiceStatus.DRAFT -> invoiceDeliveryService.deliverById(existing.id!!)
            else -> return false
        }
        return true
    }

    /**
     * Sends the club catch-up invoices whose delivery failed (see [EnrollmentCatchUpBillingListener]),
     * so a late joiner's first fee still reaches the parent. Only those older than an hour, so a
     * catch-up still being sent is not sent twice.
     */
    private fun deliverUnsentCatchUps() {
        val before = clock.instant().minus(java.time.Duration.ofHours(1))
        for (invoice in invoiceRepository.findUnsentClubCatchUps(before)) {
            try {
                invoiceDeliveryService.deliverById(invoice.id!!)
                log.info("Sent catch-up invoice {} left unsent by a failed delivery", invoice.id)
            } catch (@Suppress("TooGenericExceptionCaught") e: RuntimeException) {
                log.error("Error sending catch-up invoice {}: {}", invoice.id, e.message, e)
            }
        }
    }

    data class BatchResult(val referenceMonth: String, val generated: Int, val errors: Int)

    companion object {
        /** Stable token in the daily completion line; the metric filter in BackendStack matches it. */
        const val RUN_COMPLETED_MARKER = "INVOICE_RUN_COMPLETED"
    }
}
