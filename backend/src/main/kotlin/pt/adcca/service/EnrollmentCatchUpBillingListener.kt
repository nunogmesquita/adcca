package pt.adcca.service

import org.slf4j.LoggerFactory
import org.springframework.stereotype.Component
import org.springframework.transaction.annotation.Propagation
import org.springframework.transaction.annotation.Transactional
import org.springframework.transaction.event.TransactionPhase
import org.springframework.transaction.event.TransactionalEventListener
import java.time.LocalDate
import java.time.YearMonth
import java.time.format.DateTimeFormatter

/**
 * Generates and sends the off-cycle catch-up invoice when an enrollment becomes ACTIVE after the
 * current month's payment run has already happened. Runs AFTER the enrollment transaction commits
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

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    fun onEnrollmentActivated(event: EnrollmentActivatedEvent) {
        handle(event, LocalDate.now())
    }

    /** Extracted for testing with a fixed date. */
    fun handle(event: EnrollmentActivatedEvent, today: LocalDate) {
        val paymentDay = settingsService.getSettings().paymentDayOfMonth
        if (today.dayOfMonth <= paymentDay) {
            // On/before the payment day: the monthly batch will pick this enrollment up.
            return
        }

        val referenceMonth = YearMonth.from(today).format(monthFormat)
        try {
            val invoice = invoiceGenerationService.generateCatchUpForEnrollment(event.enrollmentId, referenceMonth)
                ?: return
            invoiceDeliveryService.deliver(invoice)
            log.info("Catch-up invoice {} generated for enrollment {}", invoice.id, event.enrollmentId)
        } catch (@Suppress("TooGenericExceptionCaught") e: RuntimeException) {
            // Never fail the enrollment because of a billing/delivery hiccup; log for admin retry.
            log.error(
                "Failed to generate/send catch-up invoice for enrollment {}: {}",
                event.enrollmentId,
                e.message,
                e,
            )
        }
    }
}
