package pt.adcca.service

import org.slf4j.LoggerFactory
import org.springframework.scheduling.annotation.Async
import org.springframework.stereotype.Component
import org.springframework.transaction.event.TransactionPhase
import org.springframework.transaction.event.TransactionalEventListener
import pt.adcca.config.AsyncConfiguration

/**
 * Bills Férias bookings once their change has committed, on its own thread so the request's
 * connection is free before ifthenpay and the PDFs. A billing failure never undoes the booking;
 * it is logged for an admin to retry.
 */
@Component
class FeriasBillingListener(
    private val feriasBillingService: FeriasBillingService,
) {

    private val log = LoggerFactory.getLogger(FeriasBillingListener::class.java)

    @Async(AsyncConfiguration.AFTER_COMMIT_EXECUTOR)
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    fun onBookingChanged(event: FeriasBookingChangedEvent) {
        event.bookingIds.forEach { id ->
            try {
                feriasBillingService.bill(id)
            } catch (@Suppress("TooGenericExceptionCaught") e: RuntimeException) {
                log.error("Failed to bill Férias booking {}: {}", id, e.message, e)
            }
        }
    }
}
