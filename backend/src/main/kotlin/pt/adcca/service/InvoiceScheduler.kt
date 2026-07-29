package pt.adcca.service

import net.javacrumbs.shedlock.spring.annotation.SchedulerLock
import org.slf4j.LoggerFactory
import org.springframework.scheduling.annotation.Scheduled
import org.springframework.stereotype.Component
import pt.adcca.model.InvoiceStatus
import pt.adcca.repository.InvoiceRepository
import pt.adcca.repository.ParentRepository
import java.time.Instant
import java.time.LocalDate
import java.time.YearMonth
import java.time.format.DateTimeFormatter

/**
 * Daily scheduled job that on the configured payment day:
 * 1. Generates invoices for all active parents
 * 2. Creates ifthenpay Pay By Link for each invoice
 * 3. Sends payment email via SES
 * 4. Marks previous month's unpaid invoices as OVERDUE
 */
@Component
class InvoiceScheduler(
    private val settingsService: SettingsService,
    private val parentRepository: ParentRepository,
    private val invoiceRepository: InvoiceRepository,
    private val invoiceGenerationService: InvoiceGenerationService,
    private val ifthenpayService: IfthenpayService,
    private val emailService: EmailService,
) {

    private val log = LoggerFactory.getLogger(InvoiceScheduler::class.java)

    @Scheduled(cron = "0 0 8 * * *")
    @SchedulerLock(name = "invoiceGeneration", lockAtLeastFor = "5m", lockAtMostFor = "30m")
    fun run() {
        runForDate(LocalDate.now())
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
        markOverdueInvoices(referenceMonth)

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

                val payLink = ifthenpayService.createPayByLink(invoice)
                if (payLink != null) {
                    invoice.payLinkUrl = payLink
                }

                emailService.sendPaymentEmail(invoice, parent, payLink ?: "")
                invoice.status = InvoiceStatus.SENT
                invoice.sentAt = Instant.now()
                invoiceRepository.save(invoice)

                generated++
            } catch (@Suppress("TooGenericExceptionCaught") e: RuntimeException) {
                log.error("Error generating invoice for parent {}: {}", parent.id, e.message, e)
                errors++
            }
        }

        log.info("Invoices generated: {}, errors: {}", generated, errors)
    }

    private fun markOverdueInvoices(currentMonth: String) {
        val previousMonth = YearMonth.parse(currentMonth).minusMonths(1)
            .format(DateTimeFormatter.ofPattern("yyyy-MM"))

        val sentInvoices = invoiceRepository.findByStatusAndReferenceMonth(InvoiceStatus.SENT, previousMonth)
        var overdue = 0

        for (invoice in sentInvoices) {
            invoice.status = InvoiceStatus.OVERDUE
            invoiceRepository.save(invoice)
            overdue++
        }

        if (overdue > 0) {
            log.info("Marked {} invoices as OVERDUE for {}", overdue, previousMonth)
        }
    }
}
