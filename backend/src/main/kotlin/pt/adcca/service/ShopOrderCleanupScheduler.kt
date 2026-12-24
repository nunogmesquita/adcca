package pt.adcca.service

import net.javacrumbs.shedlock.spring.annotation.SchedulerLock
import org.slf4j.LoggerFactory
import org.springframework.scheduling.annotation.Scheduled
import org.springframework.stereotype.Component
import pt.adcca.config.BusinessTime

/** Every night, erases the personal data of Loja orders that lapsed long ago without being paid. */
@Component
class ShopOrderCleanupScheduler(private val orders: ShopOrderAdminService) {

    private val log = LoggerFactory.getLogger(ShopOrderCleanupScheduler::class.java)

    @Scheduled(cron = "0 30 3 * * *", zone = BusinessTime.ZONE)
    @SchedulerLock(name = "shopOrderCleanup", lockAtLeastFor = "1m", lockAtMostFor = "15m")
    fun run() {
        val erased = orders.eraseLapsed()
        if (erased > 0) log.info("Erased the personal data of {} unpaid Loja orders", erased)
    }
}
