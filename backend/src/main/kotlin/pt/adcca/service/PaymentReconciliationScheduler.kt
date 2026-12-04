package pt.adcca.service

import net.javacrumbs.shedlock.spring.annotation.SchedulerLock
import org.slf4j.LoggerFactory
import org.springframework.scheduling.annotation.Scheduled
import org.springframework.stereotype.Component
import pt.adcca.config.BusinessTime
import pt.adcca.config.IfthenpayProperties

/**
 * Daily job that runs [PaymentReconciliationService] at 10:00, after the invoice (08:00) and
 * reminder (09:00) jobs. Does nothing while ifthenpay is disabled. A failed run is logged and
 * retried the next day, which the lookback window covers.
 */
@Component
class PaymentReconciliationScheduler(
    private val properties: IfthenpayProperties,
    private val reconciliationService: PaymentReconciliationService,
) {

    private val log = LoggerFactory.getLogger(PaymentReconciliationScheduler::class.java)

    @Scheduled(cron = "0 0 10 * * *", zone = BusinessTime.ZONE)
    @SchedulerLock(name = "paymentReconciliation", lockAtLeastFor = "5m", lockAtMostFor = "30m")
    fun run() {
        if (!properties.enabled) {
            log.debug("ifthenpay disabled, skipping reconciliation")
            return
        }
        try {
            reconciliationService.reconcile()
            // A CloudWatch alarm on this line's absence catches a run that failed or never started.
            log.info(RUN_COMPLETED_MARKER)
        } catch (@Suppress("TooGenericExceptionCaught") e: RuntimeException) {
            log.error("RECONCILIATION_FAILED the daily run could not complete: {}", e.message, e)
        }
    }

    companion object {
        /** Stable token in the daily completion line; the metric filter in BackendStack matches it. */
        const val RUN_COMPLETED_MARKER = "RECONCILIATION_COMPLETED"
    }
}
