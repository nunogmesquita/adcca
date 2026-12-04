package pt.adcca.service

import java.time.Clock
import java.time.LocalDate
import java.time.YearMonth
import java.time.format.DateTimeFormatter
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Component
import org.springframework.transaction.PlatformTransactionManager
import org.springframework.transaction.TransactionDefinition
import org.springframework.transaction.event.TransactionPhase
import org.springframework.transaction.event.TransactionalEventListener
import org.springframework.transaction.support.TransactionTemplate

/**
 * Generates and sends the off-cycle catch-up invoice when enrollments become ACTIVE after the
 * current month's payment run has already happened. Enrollments activated together are billed on
 * one invoice (and one email) per parent. Runs AFTER the enrollment transaction commits.
 * Generation and each delivery commit on their own: a delivery failure keeps the invoice in DRAFT,
 * and [InvoiceScheduler] sends it on its next run. If the enrollment activates on or before the
 * payment day, nothing is done here — the regular monthly batch will bill it.
 */
@Component
class EnrollmentCatchUpBillingListener(
    private val settingsService: SettingsService,
    private val invoiceGenerationService: InvoiceGenerationService,
    private val invoiceDeliveryService: InvoiceDeliveryService,
    transactionManager: PlatformTransactionManager,
    private val clock: Clock,
) {

    private val newTransaction = TransactionTemplate(transactionManager).apply {
        propagationBehavior = TransactionDefinition.PROPAGATION_REQUIRES_NEW
    }

    private val log = LoggerFactory.getLogger(EnrollmentCatchUpBillingListener::class.java)
    private val monthFormat = DateTimeFormatter.ofPattern("yyyy-MM")

    // On its own thread, so the request's connection is released before ifthenpay and the PDFs.
    @org.springframework.scheduling.annotation.Async(pt.adcca.config.AsyncConfiguration.AFTER_COMMIT_EXECUTOR)
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    fun onEnrollmentsActivated(event: EnrollmentsActivatedEvent) {
        handle(event, LocalDate.now(clock))
    }

    /** Extracted for testing with a fixed date. */
    fun handle(event: EnrollmentsActivatedEvent, today: LocalDate) {
        val paymentDay = settingsService.getSettings().paymentDayOfMonth
        if (today.dayOfMonth < paymentDay) {
            // Before the payment day: the monthly batch will pick this enrollment up. On the day
            // itself the batch may already have run (08:00), so bill now; the batch skips fees
            // already on a live invoice of the month.
            return
        }

        val referenceMonth = YearMonth.from(today).format(monthFormat)
        val invoices = try {
            newTransaction.execute {
                invoiceGenerationService.generateCatchUpForEnrollments(event.enrollmentIds, referenceMonth)
            }.orEmpty()
        } catch (@Suppress("TooGenericExceptionCaught") e: RuntimeException) {
            // Never fail the enrollment because of a billing hiccup; the error alarm tells the admin.
            log.error(
                "Failed to generate catch-up invoice for enrollments {}: {}",
                event.enrollmentIds,
                e.message,
                e,
            )
            return
        }
        invoices.forEach { invoice ->
            try {
                // Re-read in its own transaction: the generated entity is detached, its parent lazy.
                newTransaction.execute { invoiceDeliveryService.deliverById(invoice.id!!) }
                log.info("Catch-up invoice {} generated for enrollments {}", invoice.id, event.enrollmentIds)
            } catch (@Suppress("TooGenericExceptionCaught") e: RuntimeException) {
                // The invoice stays in DRAFT; the daily invoice run sends it.
                log.error("Failed to send catch-up invoice {}: {}", invoice.id, e.message, e)
            }
        }
    }
}
