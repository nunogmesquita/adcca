package pt.adcca.service

import java.time.LocalDate
import java.time.YearMonth
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Component
import org.springframework.transaction.annotation.Propagation
import org.springframework.transaction.annotation.Transactional
import org.springframework.transaction.event.TransactionPhase
import org.springframework.transaction.event.TransactionalEventListener

/**
 * Bills a colónias place that was confirmed after its billing month's invoice run (a late
 * sign-up or a waitlist promotion), which the monthly batch would otherwise never pick up. Places
 * whose month hasn't been billed yet are left to the batch. Mirrors [EnrollmentCatchUpBillingListener].
 */
@Component
class CampCatchUpBillingListener(
    private val settingsService: SettingsService,
    private val invoiceGenerationService: InvoiceGenerationService,
    private val invoiceDeliveryService: InvoiceDeliveryService,
) {

    private val log = LoggerFactory.getLogger(CampCatchUpBillingListener::class.java)

    // On its own thread, so the request's connection is released before ifthenpay and the PDFs.
    @org.springframework.scheduling.annotation.Async(pt.adcca.config.AsyncConfiguration.AFTER_COMMIT_EXECUTOR)
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    fun onCampEnrollmentConfirmed(event: CampEnrollmentConfirmedEvent) {
        handle(event, LocalDate.now(pt.adcca.config.BusinessTime.ZONE_ID))
    }

    /** Extracted for testing with a fixed date. */
    fun handle(event: CampEnrollmentConfirmedEvent, today: LocalDate) {
        if (!monthAlreadyBilled(YearMonth.parse(event.billingMonth), today)) return
        try {
            val invoice = invoiceGenerationService.generateCatchUpForCamp(event) ?: return
            invoiceDeliveryService.deliver(invoice)
            log.info(
                "Catch-up invoice {} generated for {} enrollment {}",
                invoice.id,
                event.program,
                event.enrollmentId,
            )
        } catch (@Suppress("TooGenericExceptionCaught") e: RuntimeException) {
            // Never fail the sign-up because of a billing/delivery hiccup; log for admin retry.
            log.error(
                "Failed to generate/send catch-up invoice for {} enrollment {}: {}",
                event.program,
                event.enrollmentId,
                e.message,
                e,
            )
        }
    }

    /** The batch for [month] runs on its payment day; after that, new charges for it are missed. */
    private fun monthAlreadyBilled(month: YearMonth, today: LocalDate): Boolean {
        val current = YearMonth.from(today)
        val paymentDay = settingsService.getSettings().paymentDayOfMonth
        return month < current || (month == current && today.dayOfMonth >= paymentDay)
    }
}
