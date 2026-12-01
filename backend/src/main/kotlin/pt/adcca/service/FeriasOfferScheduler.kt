package pt.adcca.service

import net.javacrumbs.shedlock.spring.annotation.SchedulerLock
import org.slf4j.LoggerFactory
import org.springframework.scheduling.annotation.Scheduled
import org.springframework.stereotype.Component

/** Every 10 minutes, ends the Férias waiting-list offers past their deadline. */
@Component
class FeriasOfferScheduler(
    private val waitlistService: FeriasWaitlistService,
) {

    private val log = LoggerFactory.getLogger(FeriasOfferScheduler::class.java)

    @Scheduled(fixedDelayString = "PT10M", initialDelayString = "PT1M")
    @SchedulerLock(name = "feriasOfferExpiry", lockAtLeastFor = "1m", lockAtMostFor = "10m")
    fun run() {
        val expired = waitlistService.expiredOfferIds().count { id ->
            try {
                waitlistService.expire(id)
            } catch (@Suppress("TooGenericExceptionCaught") e: RuntimeException) {
                // Left open: retried in 10 minutes, without holding back the other offers.
                log.error("Failed to expire Férias offer {}: {}", id, e.message, e)
                false
            }
        }
        if (expired > 0) log.info("{} Férias waiting-list offers expired", expired)
    }
}
