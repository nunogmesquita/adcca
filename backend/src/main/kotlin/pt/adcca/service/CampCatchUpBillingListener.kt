package pt.adcca.service

import java.time.Clock
import java.time.LocalDate
import java.time.YearMonth
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Component
import org.springframework.transaction.PlatformTransactionManager
import org.springframework.transaction.TransactionDefinition
import org.springframework.transaction.event.TransactionPhase
import org.springframework.transaction.event.TransactionalEventListener
import org.springframework.transaction.support.TransactionTemplate
import pt.adcca.repository.InvoiceRepository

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
    private val invoiceRepository: InvoiceRepository,
    transactionManager: PlatformTransactionManager,
    private val clock: Clock,
) {

    // Each step commits on its own, outside the sign-up's (already committed) transaction.
    private val newTransaction = TransactionTemplate(transactionManager).apply {
        propagationBehavior = TransactionDefinition.PROPAGATION_REQUIRES_NEW
    }

    private val log = LoggerFactory.getLogger(CampCatchUpBillingListener::class.java)

    // On its own thread, so the request's connection is released before ifthenpay and the PDFs.
    @org.springframework.scheduling.annotation.Async(pt.adcca.config.AsyncConfiguration.AFTER_COMMIT_EXECUTOR)
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    fun onCampEnrollmentConfirmed(event: CampEnrollmentConfirmedEvent) {
        handle(event, LocalDate.now(clock))
    }

    /** Extracted for testing with a fixed date. */
    fun handle(event: CampEnrollmentConfirmedEvent, today: LocalDate) {
        if (!monthAlreadyBilled(YearMonth.parse(event.billingMonth), today)) return
        try {
            val invoice = bill(event) ?: return
            log.info(
                "Catch-up invoice {} generated for {} enrollment {}",
                invoice.id,
                event.program,
                event.enrollmentId,
            )
        } catch (@Suppress("TooGenericExceptionCaught") e: RuntimeException) {
            // Never fail the sign-up because of a billing/delivery hiccup: the bell lists the place.
            log.error(
                "Failed to generate/send catch-up invoice for {} enrollment {}: {}",
                event.program,
                event.enrollmentId,
                e.message,
                e,
            )
        }
    }

    /**
     * Makes the place's off-cycle invoice and sends it. Generation and delivery each commit on their
     * own: a delivery failure keeps the invoice in DRAFT, and a generation failure leaves the place
     * unbilled; either way the bell lists the place to bill again. Null when the place is no longer
     * confirmed.
     */
    fun bill(event: CampEnrollmentConfirmedEvent): pt.adcca.model.Invoice? {
        val invoice = newTransaction.execute { invoiceGenerationService.generateCatchUpForCamp(event) } ?: return null
        return deliver(invoice.id!!)
    }

    /**
     * Sends the off-cycle invoice [invoiceId]. It is re-read in the delivery's own transaction: the
     * entity from the generation step is detached, and the email reads its (lazy) parent.
     */
    fun deliver(invoiceId: java.util.UUID): pt.adcca.model.Invoice? = newTransaction.execute {
        invoiceDeliveryService.deliver(invoiceRepository.findById(invoiceId).orElseThrow())
    }

    /** The batch for [month] runs on its payment day; after that, new charges for it are missed. */
    fun monthAlreadyBilled(month: YearMonth, today: LocalDate): Boolean {
        val current = YearMonth.from(today)
        val paymentDay = settingsService.getSettings().paymentDayOfMonth
        return month < current || (month == current && today.dayOfMonth >= paymentDay)
    }
}
