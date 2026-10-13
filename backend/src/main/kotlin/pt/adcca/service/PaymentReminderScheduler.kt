package pt.adcca.service

import java.time.LocalDate
import net.javacrumbs.shedlock.spring.annotation.SchedulerLock
import org.slf4j.LoggerFactory
import org.springframework.scheduling.annotation.Scheduled
import org.springframework.stereotype.Component
import pt.adcca.config.BusinessTime

/**
 * Daily scheduled job that, on the configured reminder day of the month, emails every parent with
 * an unpaid (SENT / OVERDUE) invoice. Mirrors [InvoiceScheduler]'s "fire daily, act only on day N"
 * pattern; runs at 09:00 to avoid colliding with the 08:00 invoice-generation and birthday jobs.
 * The actual sending is delegated to [PaymentReminderService] so the manual admin trigger shares
 * identical behaviour.
 */
@Component
class PaymentReminderScheduler(
    private val settingsService: SettingsService,
    private val paymentReminderService: PaymentReminderService,
) {

    private val log = LoggerFactory.getLogger(PaymentReminderScheduler::class.java)

    @Scheduled(cron = "0 0 9 * * *", zone = BusinessTime.ZONE)
    @SchedulerLock(name = "paymentReminders", lockAtLeastFor = "5m", lockAtMostFor = "30m")
    fun run() {
        runForDate(LocalDate.now())
    }

    /** Testable seam: runs the reminder sweep only when [today] is the configured reminder day. */
    fun runForDate(today: LocalDate) {
        val reminderDay = settingsService.getSettings().paymentReminderDayOfMonth
        if (today.dayOfMonth != reminderDay) {
            log.debug("Today ({}) is not the reminder day ({}), skipping", today.dayOfMonth, reminderDay)
            return
        }

        log.info("Payment reminder sweep started for {}", today)
        val result = paymentReminderService.sendRemindersForAllUnpaid()
        log.info(
            "Payment reminder sweep completed for {}: sent={}, skipped={}, failed={}",
            today,
            result.sent,
            result.skipped,
            result.failed,
        )
    }
}
