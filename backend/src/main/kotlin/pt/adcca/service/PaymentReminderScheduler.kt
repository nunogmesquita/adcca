package pt.adcca.service

import java.time.Clock
import java.time.LocalDate
import net.javacrumbs.shedlock.spring.annotation.SchedulerLock
import org.slf4j.LoggerFactory
import org.springframework.scheduling.annotation.Scheduled
import org.springframework.stereotype.Component
import pt.adcca.config.BusinessTime

/**
 * Daily scheduled job that turns invoices past their due date OVERDUE and sends the payment
 * reminders: on the day an invoice goes overdue, then every `paymentReminderIntervalDays` until it
 * is paid. Runs at 09:00 to avoid colliding with the 08:00 invoice-generation and birthday jobs.
 * The work is in [PaymentReminderService], which the manual admin trigger shares.
 */
@Component
class PaymentReminderScheduler(
    private val paymentReminderService: PaymentReminderService,
    private val clock: Clock,
) {

    private val log = LoggerFactory.getLogger(PaymentReminderScheduler::class.java)

    @Scheduled(cron = "0 0 9 * * *", zone = BusinessTime.ZONE)
    @SchedulerLock(name = "paymentReminders", lockAtLeastFor = "5m", lockAtMostFor = "30m")
    fun run() {
        runForDate(LocalDate.now(clock))
    }

    /** Testable seam: runs the sweep as if today were [today]. */
    fun runForDate(today: LocalDate) {
        log.info("Payment reminder sweep started for {}", today)
        val result = paymentReminderService.runDailySweep(today)
        log.info(
            "Payment reminder sweep completed for {}: sent={}, skipped={}, failed={}",
            today,
            result.sent,
            result.skipped,
            result.failed,
        )
    }
}
