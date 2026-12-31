package pt.adcca.service

import java.time.Clock
import java.time.LocalDate
import net.javacrumbs.shedlock.spring.annotation.SchedulerLock
import org.springframework.scheduling.annotation.Scheduled
import org.springframework.stereotype.Component
import pt.adcca.config.BusinessTime

/**
 * Makes the month's copies of the recurring financial entries. They are due on the 1st, and it runs
 * every day at 07:00, so a day it could not run is caught up on the next.
 *
 * The work lives in [RecurringEntryService] so its @Transactional applies: calling a
 * transactional method on the same bean bypasses the proxy, which made each entry its own commit.
 */
@Component
class RecurringEntryScheduler(
    private val recurringEntryService: RecurringEntryService,
    private val clock: Clock,
) {

    @Scheduled(cron = "0 0 7 * * *", zone = BusinessTime.ZONE)
    @SchedulerLock(name = "recurringEntryGeneration", lockAtLeastFor = "5m", lockAtMostFor = "15m")
    fun run() {
        recurringEntryService.generateForMonth(LocalDate.now(clock))
    }
}
