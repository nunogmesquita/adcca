package pt.adcca.service

import java.time.LocalDate
import java.time.YearMonth
import java.time.format.DateTimeFormatter
import net.javacrumbs.shedlock.spring.annotation.SchedulerLock
import org.slf4j.LoggerFactory
import org.springframework.scheduling.annotation.Scheduled
import org.springframework.stereotype.Component
import pt.adcca.config.BusinessTime
import pt.adcca.repository.ParentRepository

/**
 * Daily scheduled job that on the configured payment day:
 * 1. Generates invoices for all active parents
 * 2. Issues the Multibanco reference and MB WAY link for each invoice
 * 3. Sends the payment email via SES
 *
 * Invoices go OVERDUE, and get reminders, from [PaymentReminderScheduler] once their due date passes.
 */
@Component
class InvoiceScheduler(
    private val settingsService: SettingsService,
    private val parentRepository: ParentRepository,
    private val invoiceGenerationService: InvoiceGenerationService,
    private val invoiceDeliveryService: InvoiceDeliveryService,
) {

    private val log = LoggerFactory.getLogger(InvoiceScheduler::class.java)

    @Scheduled(cron = "0 0 8 * * *", zone = BusinessTime.ZONE)
    @SchedulerLock(name = "invoiceGeneration", lockAtLeastFor = "5m", lockAtMostFor = "30m")
    fun run() {
        runForDate(LocalDate.now())
        // Logged on every daily run, not only on payment day, so a CloudWatch alarm on its absence
        // catches a job that never ran (container down at 08:00, scheduler thread dead).
        log.info(RUN_COMPLETED_MARKER)
    }

    fun runForDate(today: LocalDate) {
        val settings = settingsService.getSettings()
        if (today.dayOfMonth != settings.paymentDayOfMonth) {
            log.debug("Today ({}) is not payment day ({}), skipping", today.dayOfMonth, settings.paymentDayOfMonth)
            return
        }

        log.info("Invoice generation started for {}", today)
        val referenceMonth = YearMonth.from(today).format(DateTimeFormatter.ofPattern("yyyy-MM"))

        generateAndSendInvoices(referenceMonth)

        log.info("Invoice generation completed for {}", today)
    }

    private fun generateAndSendInvoices(referenceMonth: String) {
        val parents = parentRepository.findAll()
        var generated = 0
        var errors = 0

        for (parent in parents) {
            try {
                val invoice = invoiceGenerationService.generateForParent(parent.id!!, referenceMonth)
                    ?: continue

                invoiceDeliveryService.deliver(invoice)

                generated++
            } catch (@Suppress("TooGenericExceptionCaught") e: RuntimeException) {
                log.error("Error generating invoice for parent {}: {}", parent.id, e.message, e)
                errors++
            }
        }

        log.info("Invoices generated: {}, errors: {}", generated, errors)
    }

    companion object {
        /** Stable token in the daily completion line; the metric filter in BackendStack matches it. */
        const val RUN_COMPLETED_MARKER = "INVOICE_RUN_COMPLETED"
    }
}
