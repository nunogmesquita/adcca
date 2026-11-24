package pt.adcca.service

import java.time.LocalDate
import java.time.YearMonth
import java.time.format.DateTimeFormatter
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Component
import org.springframework.transaction.annotation.Propagation
import org.springframework.transaction.annotation.Transactional
import org.springframework.transaction.event.TransactionPhase
import org.springframework.transaction.event.TransactionalEventListener

/**
 * Generates and sends the off-cycle catch-up invoice when enrollments become ACTIVE after the
 * current month's payment run has already happened. Enrollments activated together are billed on
 * one invoice (and one email) per parent. Runs AFTER the enrollment transaction commits
 * and in its own transaction, so a billing, pay-link, or email failure is logged without rolling
 * back the enrollment. If the enrollment activates on or before the payment day, nothing is done
 * here — the regular monthly batch will bill it.
 */
@Component
class EnrollmentCatchUpBillingListener(
    private val settingsService: SettingsService,
    private val invoiceGenerationService: InvoiceGenerationService,
    private val invoiceDeliveryService: InvoiceDeliveryService,
) {

    private val log = LoggerFactory.getLogger(EnrollmentCatchUpBillingListener::class.java)
    private val monthFormat = DateTimeFormatter.ofPattern("yyyy-MM")

    // On its own thread, so the request's connection is released before ifthenpay and the PDFs.
    @org.springframework.scheduling.annotation.Async(pt.adcca.config.AsyncConfiguration.AFTER_COMMIT_EXECUTOR)
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    fun onEnrollmentsActivated(event: EnrollmentsActivatedEvent) {
        handle(event, LocalDate.now())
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
        try {
            invoiceGenerationService.generateCatchUpForEnrollments(event.enrollmentIds, referenceMonth)
                .forEach { invoice ->
                    invoiceDeliveryService.deliver(invoice)
                    log.info("Catch-up invoice {} generated for enrollments {}", invoice.id, event.enrollmentIds)
                }
        } catch (@Suppress("TooGenericExceptionCaught") e: RuntimeException) {
            // Never fail the enrollment because of a billing/delivery hiccup; log for admin retry.
            log.error(
                "Failed to generate/send catch-up invoice for enrollments {}: {}",
                event.enrollmentIds,
                e.message,
                e,
            )
        }
    }
}
