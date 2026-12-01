package pt.adcca.service

import java.util.UUID
import org.slf4j.LoggerFactory
import org.springframework.scheduling.annotation.Async
import org.springframework.stereotype.Component
import org.springframework.transaction.event.TransactionPhase
import org.springframework.transaction.event.TransactionalEventListener
import pt.adcca.config.AsyncConfiguration

/**
 * Bills Férias bookings once their change has committed, then emails the families, on its own
 * thread so the request's connection is free before ifthenpay and the PDFs. A booking that fails
 * to bill is still in the email, without payment data, and logged for an admin to retry.
 */
@Component
class FeriasBillingListener(
    private val feriasBillingService: FeriasBillingService,
    private val feriasNotifier: FeriasNotifier,
) {

    private val log = LoggerFactory.getLogger(FeriasBillingListener::class.java)

    @Async(AsyncConfiguration.AFTER_COMMIT_EXECUTOR)
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    fun onBookingChanged(event: FeriasBookingChangedEvent) {
        val ids = event.bookingIds.distinct()
        val outcomes = mutableMapOf<UUID, FeriasBillingOutcome?>()
        val failed = mutableSetOf<UUID>()
        if (event.joint) {
            billing(ids, failed) { outcomes.putAll(feriasBillingService.billTogether(ids)) }
        } else {
            // Each booking is billed in its own transaction: one failing leaves the others' invoices.
            ids.forEach { id -> billing(listOf(id), failed) { outcomes[id] = feriasBillingService.bill(id) } }
        }
        ids.filter { it in failed }.forEach { outcomes[it] = null }
        try {
            feriasNotifier.notify(event.change, outcomes, failed)
        } catch (@Suppress("TooGenericExceptionCaught") e: RuntimeException) {
            log.error(
                "{} Failed to email the Férias change {}: {}",
                EmailService.SEND_FAILED_MARKER,
                event,
                e.message,
                e,
            )
        }
    }

    /** Runs [bill]; when it fails, [ids] are left for the admin to bill again from the bell. */
    private fun billing(ids: List<UUID>, failed: MutableSet<UUID>, bill: () -> Unit) {
        try {
            bill()
        } catch (@Suppress("TooGenericExceptionCaught") e: RuntimeException) {
            log.error("Failed to bill Férias bookings {}: {}", ids, e.message, e)
            failed.addAll(ids)
        }
    }
}
