package pt.adcca.service

import java.time.Clock
import java.time.Duration
import net.javacrumbs.shedlock.spring.annotation.SchedulerLock
import org.springframework.scheduling.annotation.Scheduled
import org.springframework.stereotype.Component
import pt.adcca.config.IfthenpayProperties
import pt.adcca.model.PaymentMethod
import pt.adcca.model.TransactionStatus
import pt.adcca.repository.IfthenpayTransactionRepository

/**
 * Every minute, asks ifthenpay about MB WAY requests still waiting. The page asks too while it is open;
 * this covers a payer who accepted and closed it, when the signed result got lost (it is sent only once).
 * After a day the daily reconciliation takes over.
 */
@Component
class MbwayStatusScheduler(
    private val properties: IfthenpayProperties,
    private val transactionRepository: IfthenpayTransactionRepository,
    private val mbway: MbwayPaymentService,
    private val clock: Clock,
) {

    @Scheduled(fixedDelayString = "PT1M", initialDelayString = "PT1M")
    @SchedulerLock(name = "mbwayStatus", lockAtLeastFor = "10s", lockAtMostFor = "5m")
    fun run() {
        if (!properties.enabled) return
        val now = clock.instant()
        transactionRepository.findAllByMethodAndStatusAndCreatedAtBetween(
            PaymentMethod.MBWAY_DIRECT,
            TransactionStatus.PENDING,
            now.minus(LOOK_BACK),
            now,
        ).forEach { mbway.refreshRequest(it.orderId) }
    }

    private companion object {
        val LOOK_BACK: Duration = Duration.ofDays(1)
    }
}
